from functools import lru_cache
from pathlib import Path
from typing import Any, Literal

import chromadb
from chromadb.api.models.Collection import Collection

from api.config import get_settings
from api.services.embeddings import embedding_signature

CollectionName = Literal[
    "job_descriptions",
    "skill_taxonomy",
    "course_descriptions",
    "question_bank",
]

ALL_COLLECTIONS: tuple[CollectionName, ...] = (
    "job_descriptions",
    "skill_taxonomy",
    "course_descriptions",
    "question_bank",
)


@lru_cache
def get_chroma_client() -> chromadb.ClientAPI:
    settings = get_settings()
    persist_path = Path(settings.chroma_persist_dir)
    persist_path.mkdir(parents=True, exist_ok=True)
    return chromadb.PersistentClient(path=str(persist_path))


def get_vector_collection(name: str) -> Collection:
    """Get or create a cosine collection tied to the current embedding space.

    Vectors from a different model or size can't be compared (and Chroma
    rejects mixed dimensions), so a collection built with another embedding
    signature is dropped and recreated. All collections are caches that the
    services re-fill from the request payloads.
    """
    client = get_chroma_client()
    signature = embedding_signature()
    metadata = {"hnsw:space": "cosine", "embedding": signature}
    collection = client.get_or_create_collection(name=name, metadata=metadata)
    if (collection.metadata or {}).get("embedding") != signature:
        client.delete_collection(name)
        collection = client.create_collection(name=name, metadata=metadata)
    return collection


def get_collection(name: CollectionName) -> Collection:
    return get_vector_collection(name)


def init_collections() -> list[str]:
    """Ensure all core vector collections exist on disk."""
    for name in ALL_COLLECTIONS:
        get_collection(name)
    return list(ALL_COLLECTIONS)


def upsert_documents(
    collection_name: CollectionName,
    ids: list[str],
    embeddings: list[list[float]],
    documents: list[str],
    metadatas: list[dict[str, Any]] | None = None,
) -> None:
    if not ids:
        return
    collection = get_collection(collection_name)
    collection.upsert(
        ids=ids,
        embeddings=embeddings,
        documents=documents,
        metadatas=metadatas,
    )


def query_similar(
    collection_name: CollectionName,
    query_embedding: list[float],
    n_results: int = 5,
    where: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    collection = get_collection(collection_name)
    count = collection.count()
    if count == 0:
        return []

    results = collection.query(
        query_embeddings=[query_embedding],
        n_results=min(n_results, count),
        where=where,
        include=["documents", "metadatas", "distances"],
    )

    matches: list[dict[str, Any]] = []
    ids = results.get("ids", [[]])[0]
    docs = results.get("documents", [[]])[0]
    metas = results.get("metadatas", [[]])[0]
    distances = results.get("distances", [[]])[0]

    for doc_id, doc, meta, dist in zip(ids, docs, metas, distances):
        similarity = max(0.0, min(1.0, 1.0 - float(dist)))
        matches.append(
            {
                "id": doc_id,
                "document": doc,
                "metadata": meta or {},
                "similarity": round(similarity, 4),
            }
        )
    return matches
