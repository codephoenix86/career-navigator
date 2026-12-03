import json
import math
from typing import Any

from api.models.constants import normalize_skill_name
from api.models.schemas import (
    CourseCatalogItem,
    CourseRecommendationRequest,
    CourseRecommendationResponse,
    RecommendedCourseItem,
)
from api.services.embeddings import embed_text
from api.services.vector_store import get_chroma_client

COURSE_COLLECTION_NAME = "platform_courses"


def _get_course_collection():
    client = get_chroma_client()
    return client.get_or_create_collection(
        name=COURSE_COLLECTION_NAME,
        metadata={"hnsw:space": "cosine"},
    )


def _compose_course_doc(course: CourseCatalogItem) -> str:
    canonical = [
        normalize_skill_name(s) for s in course.skills_taught if s and s.strip()
    ]
    parts = [f"Course: {course.title.strip()}"]
    if course.category.strip():
        parts.append(f"Category: {course.category.strip()}")
    if canonical:
        parts.append(f"Skills Taught: {', '.join(canonical)}")
    if course.description.strip():
        parts.append(f"Description: {course.description.strip()[:2500]}")
    return "\n".join(parts)


def _cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    if not vec_a or not vec_b or len(vec_a) != len(vec_b):
        return 0.0
    dot = sum(a * b for a, b in zip(vec_a, vec_b, strict=False))
    norm_a = math.sqrt(sum(a * a for a in vec_a))
    norm_b = math.sqrt(sum(b * b for b in vec_b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return max(0.0, min(1.0, dot / (norm_a * norm_b)))


def _sync_courses_to_chroma(courses: list[CourseCatalogItem]) -> dict[str, list[float]]:
    """Upsert catalog courses into ChromaDB and return their embeddings."""
    if not courses:
        return {}

    collection = _get_course_collection()
    ids: list[str] = []
    docs: list[str] = []
    embeddings: list[list[float]] = []
    metadatas: list[dict[str, Any]] = []
    vec_map: dict[str, list[float]] = {}

    for course in courses:
        cid = course.course_id.strip()
        if not cid:
            continue
        doc = _compose_course_doc(course)
        vec = embed_text(doc)
        canonical_skills = [
            normalize_skill_name(s) for s in course.skills_taught if s and s.strip()
        ]
        ids.append(cid)
        docs.append(doc)
        embeddings.append(vec)
        vec_map[cid] = vec
        metadatas.append(
            {
                "title": course.title.strip(),
                "category": course.category.strip(),
                "difficulty": course.difficulty.strip(),
                "duration": course.duration.strip(),
                "skills_json": json.dumps(canonical_skills),
            }
        )

    if ids:
        collection.upsert(
            ids=ids,
            embeddings=embeddings,
            documents=docs,
            metadatas=metadatas,
        )
    return vec_map


def recommend_courses(
    payload: CourseRecommendationRequest,
) -> CourseRecommendationResponse:
    """Rank un-enrolled courses by missing-skill coverage and semantic similarity."""
    enrolled_set = {cid.strip() for cid in payload.enrolled_course_ids if cid.strip()}

    missing_map: dict[str, str] = {}
    for raw in payload.missing_skills:
        canon = normalize_skill_name(raw)
        if canon and canon.lower() not in missing_map:
            missing_map[canon.lower()] = canon

    # Build semantic search query from missing skills and target role context
    query_parts: list[str] = []
    if payload.target_role.strip():
        query_parts.append(f"Target Role: {payload.target_role.strip()}")
    if missing_map:
        query_parts.append(
            f"Missing Skills to Learn: {', '.join(missing_map.values())}"
        )
    if payload.target_description.strip():
        query_parts.append(f"Role Context: {payload.target_description.strip()[:1500]}")

    query_text = "\n".join(query_parts) or "Software engineering and technical skills"
    query_vec = embed_text(query_text)

    # Sync provided catalog into ChromaDB or query existing ChromaDB records
    candidates: list[dict[str, Any]] = []
    if payload.courses:
        vec_map = _sync_courses_to_chroma(payload.courses)
        for c in payload.courses:
            cid = c.course_id.strip()
            if not cid or cid in enrolled_set:
                continue
            candidates.append(
                {
                    "course_id": cid,
                    "title": c.title.strip(),
                    "category": c.category.strip(),
                    "difficulty": c.difficulty.strip(),
                    "duration": c.duration.strip(),
                    "skills_taught": c.skills_taught,
                    "embedding": vec_map.get(cid, []),
                }
            )
    else:
        collection = _get_course_collection()
        stored = collection.get(include=["metadatas", "embeddings"])
        stored_ids = stored.get("ids") or []
        stored_metas = stored.get("metadatas") or []
        stored_embeds = stored.get("embeddings") or []
        for idx, cid in enumerate(stored_ids):
            if cid in enrolled_set:
                continue
            meta = (
                stored_metas[idx]
                if idx < len(stored_metas) and stored_metas[idx]
                else {}
            )
            skills_raw = meta.get("skills_json")
            skills = json.loads(skills_raw) if isinstance(skills_raw, str) else []
            emb = list(stored_embeds[idx]) if idx < len(stored_embeds) else []
            candidates.append(
                {
                    "course_id": cid,
                    "title": str(meta.get("title", "")),
                    "category": str(meta.get("category", "")),
                    "difficulty": str(meta.get("difficulty", "")),
                    "duration": str(meta.get("duration", "")),
                    "skills_taught": skills,
                    "embedding": emb,
                }
            )

    scored_items: list[RecommendedCourseItem] = []
    for item in candidates:
        course_skills_map: dict[str, str] = {}
        for raw in item["skills_taught"]:
            canon = normalize_skill_name(raw)
            if canon:
                course_skills_map[canon.lower()] = canon

        covered = [
            display for key, display in missing_map.items() if key in course_skills_map
        ]

        skill_coverage = len(covered) / len(missing_map) if missing_map else 0.0
        sem_sim = _cosine_similarity(query_vec, item["embedding"])

        # Weight missing-skill gap closure at 60% and semantic alignment at 40%
        if missing_map:
            blended = (0.60 * skill_coverage) + (0.40 * sem_sim)
        else:
            blended = sem_sim

        relevance_score = max(0, min(100, round(blended * 100)))

        if covered:
            rationale = (
                f"Closes {len(covered)} of {len(missing_map)} skill gaps: "
                f"{', '.join(covered[:4])}."
            )
        else:
            pct = round(sem_sim * 100)
            rationale = f"Builds relevant domain foundations ({pct}% role alignment)."

        scored_items.append(
            RecommendedCourseItem(
                course_id=item["course_id"],
                title=item["title"],
                category=item["category"],
                difficulty=item["difficulty"],
                duration=item["duration"],
                relevance_score=relevance_score,
                semantic_similarity=round(sem_sim, 4),
                skill_coverage_score=round(skill_coverage, 4),
                covered_missing_skills=covered,
                rationale=rationale,
            )
        )

    scored_items.sort(
        key=lambda x: (x.relevance_score, len(x.covered_missing_skills)),
        reverse=True,
    )

    return CourseRecommendationResponse(recommendations=scored_items[: payload.top_k])
