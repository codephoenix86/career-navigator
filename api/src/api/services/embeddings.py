"""Text embeddings via the Gemini embedding API.

Replaces the local sentence-transformers model, which pulled in PyTorch and
needed ~1-1.5 GB of RAM. Calls are batched and cached in memory so repeated
texts (course catalogue, job descriptions) don't spend API quota.
"""

import hashlib
import threading
from collections import OrderedDict
from functools import lru_cache

import numpy as np
from google import genai
from google.genai import types

from api.config import get_settings

# The API accepts at most 100 texts per batch request.
_BATCH_SIZE = 100
_CACHE_MAX_ENTRIES = 4096
_TASK_TYPE = "SEMANTIC_SIMILARITY"

_cache: "OrderedDict[str, list[float]]" = OrderedDict()
_cache_lock = threading.Lock()


class EmbeddingConfigurationError(RuntimeError):
    """Raised when GOOGLE_API_KEY is missing for an embedding call."""


def embedding_dimensions() -> int:
    return get_settings().embedding_dimensions


def embedding_signature() -> str:
    """Identifies the vector space; stored on Chroma collections to detect changes."""
    settings = get_settings()
    return f"gemini:{settings.embedding_model}:{settings.embedding_dimensions}"


@lru_cache
def _client() -> genai.Client:
    settings = get_settings()
    if not settings.google_api_key.strip():
        raise EmbeddingConfigurationError(
            "GOOGLE_API_KEY is not configured in the environment."
        )
    return genai.Client(api_key=settings.google_api_key)


def _cache_key(text: str) -> str:
    return hashlib.sha256(f"{embedding_signature()}|{text}".encode("utf-8")).hexdigest()


def _normalize(values: list[float]) -> list[float]:
    vec = np.asarray(values, dtype=np.float32)
    norm = float(np.linalg.norm(vec))
    if norm == 0.0:
        return vec.tolist()
    return (vec / norm).tolist()


def _embed_uncached(texts: list[str]) -> list[list[float]]:
    settings = get_settings()
    client = _client()
    out: list[list[float]] = []
    for start in range(0, len(texts), _BATCH_SIZE):
        chunk = texts[start : start + _BATCH_SIZE]
        result = client.models.embed_content(
            model=settings.embedding_model,
            contents=chunk,
            config=types.EmbedContentConfig(
                task_type=_TASK_TYPE,
                output_dimensionality=settings.embedding_dimensions,
            ),
        )
        embeddings = result.embeddings or []
        if len(embeddings) != len(chunk):
            raise RuntimeError("Embedding API returned an unexpected number of vectors")
        # Truncated Gemini vectors are not unit length; normalize for cosine use.
        out.extend(_normalize(list(e.values or [])) for e in embeddings)
    return out


def embed_texts(texts: list[str]) -> list[list[float]]:
    if not texts:
        return []

    cleaned = [t.strip() for t in texts]
    results: list[list[float] | None] = [None] * len(cleaned)
    missing: dict[str, list[int]] = {}

    with _cache_lock:
        for i, text in enumerate(cleaned):
            if not text:
                results[i] = [0.0] * embedding_dimensions()
                continue
            key = _cache_key(text)
            hit = _cache.get(key)
            if hit is not None:
                _cache.move_to_end(key)
                results[i] = hit
            else:
                missing.setdefault(text, []).append(i)

    if missing:
        unique = list(missing.keys())
        vectors = _embed_uncached(unique)
        with _cache_lock:
            for text, vec in zip(unique, vectors):
                _cache[_cache_key(text)] = vec
                for i in missing[text]:
                    results[i] = vec
            while len(_cache) > _CACHE_MAX_ENTRIES:
                _cache.popitem(last=False)

    return [r if r is not None else [0.0] * embedding_dimensions() for r in results]


def embed_text(text: str) -> list[float]:
    return embed_texts([text])[0]


def cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    a = np.array(vec_a, dtype=np.float32)
    b = np.array(vec_b, dtype=np.float32)
    denom = float(np.linalg.norm(a) * np.linalg.norm(b))
    if denom == 0.0:
        return 0.0
    score = float(np.dot(a, b) / denom)
    return max(0.0, min(1.0, score))
