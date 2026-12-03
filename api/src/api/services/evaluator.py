import os
import re

from langchain_core.prompts import ChatPromptTemplate
from langchain_google_genai import ChatGoogleGenerativeAI

import api.config as app_config
from api.models.schemas import (
    InterviewEvaluateRequest,
    InterviewEvaluateResponse,
)
from api.services.interview_engine import get_session_context
from api.services.llm_retry import invoke_chain_with_retry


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


def _build_effective_job_context(payload: InterviewEvaluateRequest) -> str:
    parts: list[str] = []
    if payload.job_context.strip():
        parts.append(payload.job_context.strip())

    if payload.session_id:
        session = get_session_context(payload.session_id)
        if session is not None:
            skills = ", ".join(session.required_skills) or "General engineering"
            parts.append(f"Role: {session.job_title} | Required Skills: {skills}")
            if session.job_description:
                parts.append(session.job_description[:800])

    return "\n".join(parts) or "Software Engineering Internship"


def _fallback_evaluate_response(
    payload: InterviewEvaluateRequest,
    effective_context: str,
) -> InterviewEvaluateResponse:
    response_text = payload.student_response.strip()
    lower_resp = response_text.lower()
    word_count = len(re.findall(r"\w+", response_text))

    topics = [t.strip() for t in payload.expected_topics if t and t.strip()]
    covered_topics: list[str] = []
    missed_topics: list[str] = []

    for topic in topics:
        tokens = [tok for tok in re.findall(r"\w+", topic.lower()) if len(tok) > 2]
        if any(tok in lower_resp for tok in tokens) or topic.lower() in lower_resp:
            covered_topics.append(topic)
        else:
            missed_topics.append(topic)

    # Compute deterministic 0-10 score from depth + topic coverage
    if word_count < 8:
        base_score = 2
    elif word_count < 25:
        base_score = 4
    elif word_count < 60:
        base_score = 6
    else:
        base_score = 7

    if topics:
        coverage_ratio = len(covered_topics) / len(topics)
        score = round((0.5 * base_score) + (0.5 * (coverage_ratio * 10)))
    else:
        score = base_score

    score = max(0, min(10, score))

    strong_points: list[str] = []
    if covered_topics:
        strong_points.append(
            f"Addressed key expected concepts: {', '.join(covered_topics)}."
        )
    if word_count >= 25:
        strong_points.append(
            "Provided a structured explanation with concrete implementation context."
        )
    if not strong_points:
        strong_points.append("Attempted to answer the core prompt directly.")

    improvement_areas: list[str] = []
    if missed_topics:
        improvement_areas.append(
            f"Explicitly cover missing rubric topics: {', '.join(missed_topics)}."
        )
    if word_count < 30:
        improvement_areas.append(
            "Expand with concrete architectural trade-offs, edge cases, and metrics."
        )
    if not improvement_areas:
        improvement_areas.append(
            "Quantify system impact or latency/reliability trade-offs even further."
        )

    outline_topics = topics or ["Core concept", "Architecture trade-offs", "Edge cases"]
    suggested_outline = (
        f"1. Define the core approach for {effective_context.splitlines()[0]}.\n"
        f"2. Walk through concrete implementation details covering: "
        f"{', '.join(outline_topics)}.\n"
        f"3. Conclude with edge cases, failure handling, and measurable trade-offs."
    )

    feedback = (
        f"Scored {score}/10. "
        + (
            f"Covered {len(covered_topics)} of {len(topics)} expected rubric topics. "
            if topics
            else ""
        )
        + improvement_areas[0]
    )

    return InterviewEvaluateResponse(
        score=score,
        feedback=feedback,
        strong_points=strong_points,
        improvement_areas=improvement_areas,
        suggested_answer_outline=suggested_outline,
    )


def evaluate_interview_response(
    payload: InterviewEvaluateRequest,
) -> InterviewEvaluateResponse:
    """Grade a candidate's interview answer using structured Gemini rubric output."""
    effective_context = _build_effective_job_context(payload)
    api_key, model_name = _get_gemini_credentials()

    if not api_key:
        return _fallback_evaluate_response(payload, effective_context)

    try:
        llm = ChatGoogleGenerativeAI(
            model=model_name,
            google_api_key=api_key,
            temperature=0.2,
        )
        structured_llm = llm.with_structured_output(InterviewEvaluateResponse)

        topics_str = (
            ", ".join(t.strip() for t in payload.expected_topics if t.strip())
            or "Technical accuracy, clarity, trade-off awareness, practical depth"
        )

        prompt = ChatPromptTemplate.from_messages(
            [
                (
                    "system",
                    (
                        "You are a calibrated senior technical interviewer grading a "
                        "candidate's mock interview response.\n"
                        "Evaluate strictly against the rubric:\n"
                        "- 0-2: Incorrect, off-topic, or non-substantive answer.\n"
                        "- 3-4: Superficial overview missing key technical mechanics.\n"
                        "- 5-6: Solid foundational answer but misses trade-offs or "
                        "edge cases.\n"
                        "- 7-8: Strong, accurate, practical explanation covering most "
                        "expected topics.\n"
                        "- 9-10: Exceptional depth, clear trade-offs, edge cases, and "
                        "production awareness.\n\n"
                        "Return concise, constructive feedback, 2-4 specific "
                        "strong_points, 2-4 actionable improvement_areas, and a clear "
                        "suggested_answer_outline."
                    ),
                ),
                (
                    "human",
                    (
                        "Job Context:\n{job_context}\n\n"
                        "Interview Question:\n{question}\n\n"
                        "Expected Rubric Topics:\n{expected_topics}\n\n"
                        "Candidate Response:\n{student_response}"
                    ),
                ),
            ]
        )

        chain = prompt | structured_llm
        raw_eval = invoke_chain_with_retry(
            chain,
            {
                "job_context": effective_context,
                "question": payload.question.strip(),
                "expected_topics": topics_str,
                "student_response": payload.student_response.strip(),
            },
        )

        if isinstance(raw_eval, InterviewEvaluateResponse):
            clamped_score = max(0, min(10, int(raw_eval.score)))
            strong = [s.strip() for s in raw_eval.strong_points if s and s.strip()]
            improve = [s.strip() for s in raw_eval.improvement_areas if s and s.strip()]
            return InterviewEvaluateResponse(
                score=clamped_score,
                feedback=raw_eval.feedback.strip()
                or f"Evaluated response at {clamped_score}/10.",
                strong_points=strong or ["Addressed the core question directly."],
                improvement_areas=improve
                or ["Include concrete production trade-offs and edge cases."],
                suggested_answer_outline=raw_eval.suggested_answer_outline.strip()
                or (
                    "Structure your answer around problem,"
                    "architecture, and trade-offs.",
                ),
            )
    except Exception:
        pass

    return _fallback_evaluate_response(payload, effective_context)
