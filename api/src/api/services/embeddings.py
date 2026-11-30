from functools import lru_cache

import numpy as np
from sentence_transformers import SentenceTransformer

from api.config import get_settings


@lru_cache
def get_embedding_model() -> SentenceTransformer:
    settings = get_settings()
    return SentenceTransformer(settings.embedding_model)


def embed_text(text: str) -> list[float]:
    cleaned = text.strip()
    if not cleaned:
        return [0.0] * 384

    model = get_embedding_model()
    vector = model.encode(cleaned, normalize_embeddings=True)
    return vector.tolist()


def embed_texts(texts: list[str]) -> list[list[float]]:
    if not texts:
        return []

    cleaned = [t.strip() if t.strip() else " " for t in texts]
    model = get_embedding_model()
    vectors = model.encode(cleaned, normalize_embeddings=True)
    return vectors.tolist()


def cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    a = np.array(vec_a, dtype=np.float32)
    b = np.array(vec_b, dtype=np.float32)
    denom = float(np.linalg.norm(a) * np.linalg.norm(b))
    if denom == 0.0:
        return 0.0
    score = float(np.dot(a, b) / denom)
    return max(0.0, min(1.0, score))
