import json
import math
from typing import Any

from api.models.constants import normalize_skill_name
from api.models.schemas import (
    CandidateMatchRequest,
    CandidateMatchResponse,
    JobIndexRequest,
    JobIndexResponse,
)
from api.services.embeddings import embed_text
from api.services.vector_store import get_chroma_client

JOB_COLLECTION_NAME = "job_descriptions"


def _get_job_collection():
    client = get_chroma_client()
    return client.get_or_create_collection(
        name=JOB_COLLECTION_NAME,
        metadata={"hnsw:space": "cosine"},
    )


def _compose_job_document(
    title: str,
    description: str,
    required_skills: list[str],
    company: str = "",
) -> str:
    canonical_skills = [
        normalize_skill_name(s) for s in required_skills if s and s.strip()
    ]
    parts = [f"Role: {title.strip()}"]
    if company.strip():
        parts.append(f"Company: {company.strip()}")
    if canonical_skills:
        parts.append(f"Required Skills: {', '.join(canonical_skills)}")
    if description.strip():
        parts.append(f"Description: {description.strip()[:3000]}")
    return "\n".join(parts)


def _compose_candidate_document(payload: CandidateMatchRequest) -> str:
    canonical_skills = [
        normalize_skill_name(s) for s in payload.candidate_skills if s and s.strip()
    ]
    parts: list[str] = []
    if canonical_skills:
        parts.append(f"Skills: {', '.join(canonical_skills)}")
    if payload.experience_summary.strip():
        parts.append(f"Experience: {payload.experience_summary.strip()[:2000]}")
    if payload.candidate_projects:
        cleaned_projects = [p.strip() for p in payload.candidate_projects if p.strip()]
        if cleaned_projects:
            parts.append(f"Projects: {' | '.join(cleaned_projects)[:2000]}")
    if payload.education_summary.strip():
        parts.append(f"Education: {payload.education_summary.strip()}")
    return "\n".join(parts)


def _cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    if not vec_a or not vec_b or len(vec_a) != len(vec_b):
        return 0.0
    dot = sum(a * b for a, b in zip(vec_a, vec_b, strict=False))
    norm_a = math.sqrt(sum(a * a for a in vec_a))
    norm_b = math.sqrt(sum(b * b for b in vec_b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    raw = dot / (norm_a * norm_b)
    return max(0.0, min(1.0, raw))


def _compute_skill_overlap(
    candidate_skills: list[str],
    required_skills: list[str],
) -> tuple[float, list[str], list[str]]:
    cand_map: dict[str, str] = {}
    for raw in candidate_skills:
        canon = normalize_skill_name(raw)
        if canon:
            cand_map[canon.lower()] = canon

    req_seen: dict[str, str] = {}
    for raw in required_skills:
        canon = normalize_skill_name(raw)
        if canon and canon.lower() not in req_seen:
            req_seen[canon.lower()] = canon

    if not req_seen:
        return 1.0, [], []

    matched = [display for key, display in req_seen.items() if key in cand_map]
    missing = [display for key, display in req_seen.items() if key not in cand_map]
    ratio = len(matched) / len(req_seen)
    return ratio, matched, missing


def _build_rationale(
    overall_score: int,
    semantic_similarity: float,
    matched_skills: list[str],
    missing_skills: list[str],
    job_title: str,
) -> str:
    role_label = job_title.strip() or "this role"
    sem_pct = round(semantic_similarity * 100)

    if overall_score >= 80:
        tier = f"Strong fit for {role_label}"
    elif overall_score >= 55:
        tier = f"Moderate fit for {role_label}"
    else:
        tier = f"Low alignment with {role_label}"

    clauses = [f"{tier} ({sem_pct}% semantic profile alignment)."]

    if matched_skills:
        top_matched = ", ".join(matched_skills[:5])
        suffix = (
            f" (+{len(matched_skills) - 5} more)" if len(matched_skills) > 5 else ""
        )
        clauses.append(f"Demonstrates key required skills: {top_matched}{suffix}.")

    if missing_skills:
        top_missing = ", ".join(missing_skills[:4])
        clauses.append(f"Missing requirements: {top_missing}.")

    return " ".join(clauses)


def index_job_description(payload: JobIndexRequest) -> JobIndexResponse:
    """Embed and upsert a job posting into ChromaDB's job_descriptions collection."""
    collection = _get_job_collection()
    doc_text = _compose_job_document(
        title=payload.title,
        description=payload.description,
        required_skills=payload.required_skills,
        company=payload.company,
    )
    embedding = embed_text(doc_text)
    canonical_skills = [
        normalize_skill_name(s) for s in payload.required_skills if s and s.strip()
    ]

    metadata: dict[str, Any] = {
        "title": payload.title.strip(),
        "company": payload.company.strip(),
        "domain": payload.domain.strip(),
        "required_skills_json": json.dumps(canonical_skills),
    }

    collection.upsert(
        ids=[payload.job_id.strip()],
        embeddings=[embedding],
        documents=[doc_text],
        metadatas=[metadata],
    )

    return JobIndexResponse(
        job_id=payload.job_id.strip(),
        indexed=True,
        collection=JOB_COLLECTION_NAME,
    )


def match_candidate_to_job(
    payload: CandidateMatchRequest,
) -> CandidateMatchResponse:
    """Compute hybrid semantic (70%) + canonical skill overlap (30%) match score."""
    candidate_doc = _compose_candidate_document(payload)
    if not candidate_doc.strip():
        _, matched, missing = _compute_skill_overlap([], payload.required_skills)
        return CandidateMatchResponse(
            overall_score=0,
            semantic_similarity=0.0,
            skill_overlap_score=0.0,
            matched_skills=matched,
            missing_skills=missing,
            rationale=(
                "Candidate profile lacks skills, projects, or experience details."
            ),
        )

    candidate_vec = embed_text(candidate_doc)

    effective_title = payload.job_title
    effective_required_skills = list(payload.required_skills)
    semantic_similarity: float | None = None

    # 1. Try querying indexed job vector from ChromaDB if job_id is supplied
    if payload.job_id and payload.job_id.strip():
        try:
            collection = _get_job_collection()
            existing = collection.get(
                ids=[payload.job_id.strip()],
                include=["metadatas", "embeddings"],
            )
            if existing and existing.get("ids"):
                metas = existing.get("metadatas") or []
                embeds = existing.get("embeddings") or []
                if metas and metas[0]:
                    meta = metas[0]
                    if not effective_title and isinstance(meta.get("title"), str):
                        effective_title = meta["title"]
                    if not effective_required_skills and isinstance(
                        meta.get("required_skills_json"), str
                    ):
                        effective_required_skills = json.loads(
                            meta["required_skills_json"]
                        )
                if embeds is not None and len(embeds) > 0:
                    job_vec = list(embeds[0])
                    semantic_similarity = _cosine_similarity(candidate_vec, job_vec)
        except Exception:
            semantic_similarity = None

    # 2. Fallback to inline embedding if job was not pre-indexed in ChromaDB
    if semantic_similarity is None:
        job_doc = _compose_job_document(
            title=effective_title or "Internship Role",
            description=payload.job_description,
            required_skills=effective_required_skills,
        )
        job_vec = embed_text(job_doc)
        semantic_similarity = _cosine_similarity(candidate_vec, job_vec)

    # 3. Compute canonical exact skill overlap
    skill_overlap, matched_skills, missing_skills = _compute_skill_overlap(
        candidate_skills=payload.candidate_skills,
        required_skills=effective_required_skills,
    )

    # 4. Blend 70% semantic cosine similarity + 30% exact canonical skill overlap
    blended = (0.70 * semantic_similarity) + (0.30 * skill_overlap)
    overall_score = max(0, min(100, round(blended * 100)))

    rationale = _build_rationale(
        overall_score=overall_score,
        semantic_similarity=semantic_similarity,
        matched_skills=matched_skills,
        missing_skills=missing_skills,
        job_title=effective_title,
    )

    return CandidateMatchResponse(
        overall_score=overall_score,
        semantic_similarity=round(semantic_similarity, 4),
        skill_overlap_score=round(skill_overlap, 4),
        matched_skills=matched_skills,
        missing_skills=missing_skills,
        rationale=rationale,
    )
