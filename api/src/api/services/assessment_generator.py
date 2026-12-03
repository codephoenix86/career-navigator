import json
import math
import os
import uuid
from typing import Any

from langchain_core.prompts import ChatPromptTemplate
from langchain_google_genai import ChatGoogleGenerativeAI

import api.config as app_config
from api.models.constants import normalize_skill_name
from api.models.schemas import (
    AssessmentGenerateRequest,
    AssessmentGenerateResponse,
    GeneratedMCQItem,
    StructuredMCQBatch,
)
from api.services.embeddings import embed_text
from api.services.llm_retry import invoke_chain_with_retry
from api.services.vector_store import get_chroma_client

QUESTION_BANK_COLLECTION = "question_bank"
DUPLICATE_SIMILARITY_THRESHOLD = 0.88


def _get_question_bank_collection():
    client = get_chroma_client()
    return client.get_or_create_collection(
        name=QUESTION_BANK_COLLECTION,
        metadata={"hnsw:space": "cosine"},
    )


def _cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    if not vec_a or not vec_b or len(vec_a) != len(vec_b):
        return 0.0
    dot = sum(a * b for a, b in zip(vec_a, vec_b, strict=False))
    norm_a = math.sqrt(sum(a * a for a in vec_a))
    norm_b = math.sqrt(sum(b * b for b in vec_b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return max(0.0, min(1.0, dot / (norm_a * norm_b)))


def _is_near_duplicate(
    candidate_vec: list[float],
    existing_vectors: list[list[float]],
    threshold: float = DUPLICATE_SIMILARITY_THRESHOLD,
) -> bool:
    for vec in existing_vectors:
        if _cosine_similarity(candidate_vec, vec) > threshold:
            return True
    return False


def _validate_and_normalize_mcq(item: GeneratedMCQItem) -> GeneratedMCQItem | None:
    question = item.question.strip()
    options = [opt.strip() for opt in item.options if opt and opt.strip()]
    if not question or len(options) != 4 or len(set(options)) < 4:
        return None

    answer = item.correct_answer.strip()
    # Ensure correct_answer matches one of the 4 options verbatim
    if answer not in options:
        lower_map = {opt.lower(): opt for opt in options}
        if answer.lower() in lower_map:
            answer = lower_map[answer.lower()]
        else:
            return None

    explanation = item.explanation.strip() or f"The correct option is {answer}."
    return GeneratedMCQItem(
        question=question,
        options=options,
        correct_answer=answer,
        explanation=explanation,
    )


def _fallback_mcqs(skill: str, difficulty: str, count: int) -> list[GeneratedMCQItem]:
    templates = [
        GeneratedMCQItem(
            question=(
                f"Which practice best improves reliability when building "
                f"production systems with {skill}?"
            ),
            options=[
                "Validating inputs and handling edge-case failures explicitly",
                "Skipping automated tests to speed up deployment",
                "Hardcoding environment secrets directly in source files",
                "Ignoring error logs until users report outages",
            ],
            correct_answer=(
                "Validating inputs and handling edge-case failures explicitly"
            ),
            explanation=(
                f"Explicit input validation and error handling prevent silent "
                f"failures in {skill} applications."
            ),
        ),
        GeneratedMCQItem(
            question=(
                f"When debugging a {difficulty}-level performance bottleneck in "
                f"{skill}, what should be the first step?"
            ),
            options=[
                "Profile and measure latency or resource usage before optimizing",
                "Rewrite the entire codebase from scratch immediately",
                "Disable caching across all environments",
                "Increase timeouts without inspecting execution traces",
            ],
            correct_answer=(
                "Profile and measure latency or resource usage before optimizing"
            ),
            explanation=(
                "Empirical profiling pinpoints the actual bottleneck instead of "
                "relying on guesswork."
            ),
        ),
        GeneratedMCQItem(
            question=(
                f"What is a key benefit of modularizing components in a {skill} "
                f"project?"
            ),
            options=[
                "Isolated unit testing and clearer separation of responsibilities",
                "Eliminating the need for version control",
                "Preventing any code reuse across modules",
                "Forcing all modules to share global mutable state",
            ],
            correct_answer=(
                "Isolated unit testing and clearer separation of responsibilities"
            ),
            explanation=(
                "Modular design decouples logic so components can be tested and "
                "maintained independently."
            ),
        ),
    ]
    return templates[:count]


def _get_gemini_credentials() -> tuple[str, str]:
    cfg = getattr(app_config, "settings", None)
    if cfg is None and callable(getattr(app_config, "get_settings", None)):
        cfg = app_config.get_settings()

    api_key = (
        getattr(cfg, "gemini_api_key", "")
        or getattr(cfg, "GEMINI_API_KEY", "")
        or os.getenv("GEMINI_API_KEY", "")
    )
    model = (
        getattr(cfg, "gemini_model", "")
        or getattr(cfg, "GEMINI_MODEL", "")
        or os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
    )
    return api_key, model


def _invoke_gemini_mcq_generator(
    skill: str, difficulty: str, target_count: int
) -> list[GeneratedMCQItem]:
    api_key, model_name = _get_gemini_credentials()
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY is not configured")

    llm = ChatGoogleGenerativeAI(
        model=model_name,
        google_api_key=api_key,
        temperature=0.7,
    )
    structured_llm = llm.with_structured_output(StructuredMCQBatch)

    prompt = ChatPromptTemplate.from_messages(
        [
            (
                "system",
                (
                    "You are a senior technical interviewer creating multiple-choice "
                    "assessment questions. Generate practical, unambiguous, distinct "
                    "questions tailored to the requested skill and difficulty. "
                    "Each question must have exactly 4 distinct options, and "
                    "correct_answer must exactly match one of the 4 strings in options."
                ),
            ),
            (
                "human",
                (
                    "Generate {count} unique {difficulty}-level multiple-choice "
                    "questions assessing practical knowledge of {skill}."
                ),
            ),
        ]
    )

    chain = prompt | structured_llm
    raw_batch = invoke_chain_with_retry(
        chain,
        {
            "skill": skill,
            "difficulty": difficulty,
            "count": target_count,
        },
    )
    if not isinstance(raw_batch, StructuredMCQBatch):
        return []
    return raw_batch.questions


def generate_assessment_mcqs(
    payload: AssessmentGenerateRequest,
) -> AssessmentGenerateResponse:
    """Generate schema-valid MCQs and filter near-duplicates via ChromaDB."""
    canonical_skill = normalize_skill_name(payload.skill) or payload.skill.strip()
    difficulty = payload.difficulty
    requested_count = payload.count
    fetch_count = min(requested_count + 2, 15)

    source: str = "ai"
    try:
        candidates = _invoke_gemini_mcq_generator(
            skill=canonical_skill,
            difficulty=difficulty,
            target_count=fetch_count,
        )
    except Exception:
        source = "fallback"
        candidates = _fallback_mcqs(
            skill=canonical_skill,
            difficulty=difficulty,
            count=requested_count,
        )

    # Load existing question embeddings for this skill from ChromaDB
    collection = _get_question_bank_collection()
    existing_vectors: list[list[float]] = []
    try:
        stored = collection.get(
            where={"skill_key": canonical_skill.lower()},
            include=["embeddings"],
        )
        stored_embeds = stored.get("embeddings") or []
        existing_vectors = [list(vec) for vec in stored_embeds if vec is not None]
    except Exception:
        existing_vectors = []

    accepted: list[GeneratedMCQItem] = []
    filtered_duplicates = 0

    new_ids: list[str] = []
    new_embeddings: list[list[float]] = []
    new_docs: list[str] = []
    new_metadatas: list[dict[str, Any]] = []

    for raw_item in candidates:
        if len(accepted) >= requested_count:
            break

        normalized = _validate_and_normalize_mcq(raw_item)
        if normalized is None:
            continue

        q_vec = embed_text(normalized.question)
        if _is_near_duplicate(q_vec, existing_vectors):
            filtered_duplicates += 1
            continue

        # Track in-batch vectors as well so batch duplicates are also caught
        existing_vectors.append(q_vec)
        accepted.append(normalized)

        new_ids.append(f"mcq_{uuid.uuid4().hex}")
        new_embeddings.append(q_vec)
        new_docs.append(normalized.question)
        new_metadatas.append(
            {
                "skill": canonical_skill,
                "skill_key": canonical_skill.lower(),
                "difficulty": difficulty,
                "options_json": json.dumps(normalized.options),
                "correct_answer": normalized.correct_answer,
            }
        )

    if new_ids:
        try:
            collection.upsert(
                ids=new_ids,
                embeddings=new_embeddings,
                documents=new_docs,
                metadatas=new_metadatas,
            )
        except Exception:
            pass

    return AssessmentGenerateResponse(
        skill=canonical_skill,
        difficulty=difficulty,
        questions=accepted,
        filtered_duplicates=filtered_duplicates,
        source="ai" if source == "ai" else "fallback",
    )
