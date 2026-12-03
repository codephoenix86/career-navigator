import os
import threading
import time
import uuid
from dataclasses import dataclass, field

from langchain_core.chat_history import InMemoryChatMessageHistory
from langchain_core.messages import AIMessage, HumanMessage
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_google_genai import ChatGoogleGenerativeAI
from pydantic import BaseModel, Field

import api.config as app_config
from api.models.constants import normalize_skill_name
from api.models.schemas import (
    InterviewQuestionResponse,
    InterviewRespondRequest,
    InterviewStartRequest,
)
from api.services.llm_retry import invoke_chain_with_retry

SESSION_TTL_SECONDS = 4 * 60 * 60  # 4 hours


class StructuredInterviewTurn(BaseModel):
    question: str = Field(..., min_length=5)
    context: str = Field(default="")
    expected_topics: list[str] = Field(default_factory=list)


@dataclass
class InterviewSessionState:
    session_id: str
    student_id: str
    job_title: str
    job_description: str
    required_skills: list[str]
    student_skills: list[str]
    total_rounds: int
    round_number: int = 1
    is_completed: bool = False
    history: InMemoryChatMessageHistory = field(
        default_factory=InMemoryChatMessageHistory
    )
    updated_at: float = field(default_factory=time.time)


_SESSIONS: dict[str, InterviewSessionState] = {}
_SESSIONS_LOCK = threading.Lock()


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


def _evict_expired_sessions(now: float) -> None:
    expired_ids = [
        sid
        for sid, state in _SESSIONS.items()
        if (now - state.updated_at) > SESSION_TTL_SECONDS
    ]
    for sid in expired_ids:
        _SESSIONS.pop(sid, None)


def _fallback_turn(
    state: InterviewSessionState,
    previous_answer: str | None = None,
) -> StructuredInterviewTurn:
    skills = state.required_skills or state.student_skills or ["Software Engineering"]
    skill_idx = (state.round_number - 1) % len(skills)
    focus_skill = skills[skill_idx]

    if state.round_number == 1:
        return StructuredInterviewTurn(
            question=(
                f"To kick things off for the {state.job_title} role, walk me through "
                f"a project where you used {focus_skill} and explain one key "
                f"architectural decision you made."
            ),
            context=f"Opening round assessing practical {focus_skill} experience.",
            expected_topics=[focus_skill, "Architecture trade-offs", "Implementation"],
        )

    if state.round_number == state.total_rounds:
        return StructuredInterviewTurn(
            question=(
                f"For our final question: describe a challenging bug or production "
                f"incident you faced involving {focus_skill}, how you diagnosed it, "
                f"and what you changed afterward."
            ),
            context="Final behavioral and debugging depth round.",
            expected_topics=["Root cause analysis", "Debugging", "Preventive measures"],
        )

    snippet = (previous_answer or "").strip()[:80]
    follow_note = (
        f"Building on your previous point ({snippet}...), "
        if snippet
        else "Continuing our discussion, "
    )
    return StructuredInterviewTurn(
        question=(
            f"{follow_note}how would you handle scalability, error handling, and "
            f"testing in a {focus_skill} service under heavy load?"
        ),
        context=f"Round {state.round_number} technical deep-dive on {focus_skill}.",
        expected_topics=[focus_skill, "Error handling", "Scalability", "Testing"],
    )


def _generate_next_turn(
    state: InterviewSessionState,
    previous_answer: str | None = None,
) -> StructuredInterviewTurn:
    api_key, model_name = _get_gemini_credentials()
    if not api_key:
        return _fallback_turn(state, previous_answer)

    try:
        llm = ChatGoogleGenerativeAI(
            model=model_name,
            google_api_key=api_key,
            temperature=0.6,
        )
        structured_llm = llm.with_structured_output(StructuredInterviewTurn)

        req_skills_str = ", ".join(state.required_skills) or "General engineering"
        cand_skills_str = ", ".join(state.student_skills) or "Not specified"
        desc_excerpt = state.job_description.strip()[:1200] or "Not provided"

        prompt = ChatPromptTemplate.from_messages(
            [
                (
                    "system",
                    (
                        "You are an experienced technical interviewer conducting a "
                        "realistic, progressive mock interview for the role of "
                        "{job_title}.\n"
                        "Target Required Skills: {required_skills}\n"
                        "Candidate Profile Skills: {student_skills}\n"
                        "Job Context: {job_description}\n\n"
                        "Rules:\n"
                        "- Ask exactly ONE focused interview question per turn.\n"
                        "- Adapt each follow-up directly to the candidate's previous "
                        "answer—probe trade-offs, edge cases, or gaps if an answer was "
                        "brief, or escalate complexity if it was strong.\n"
                        "- Progress across rounds from core fundamentals (Round 1) to "
                        "system/design trade-offs and behavioral ownership"
                        "in later rounds.\n"
                        "- Populate expected_topics with 2-4 concise evaluation points."
                    ),
                ),
                MessagesPlaceholder("history"),
                (
                    "human",
                    (
                        "Generate the interview question for Round {round_number} of "
                        "{total_rounds}."
                    ),
                ),
            ]
        )

        chain = prompt | structured_llm
        result = invoke_chain_with_retry(
            chain,
            {
                "job_title": state.job_title,
                "required_skills": req_skills_str,
                "student_skills": cand_skills_str,
                "job_description": desc_excerpt,
                "history": state.history.messages,
                "round_number": state.round_number,
                "total_rounds": state.total_rounds,
            },
        )
        if isinstance(result, StructuredInterviewTurn) and result.question.strip():
            return result
    except Exception:
        pass

    return _fallback_turn(state, previous_answer)


def start_interview_session(
    payload: InterviewStartRequest,
) -> InterviewQuestionResponse:
    """Create a new stateful interview session and generate Round 1's question."""
    now = time.time()
    session_id = f"intv_{uuid.uuid4().hex}"

    canonical_req = [
        normalize_skill_name(s) for s in payload.required_skills if s and s.strip()
    ]
    canonical_cand = [
        normalize_skill_name(s) for s in payload.student_skills if s and s.strip()
    ]

    state = InterviewSessionState(
        session_id=session_id,
        student_id=payload.student_id.strip(),
        job_title=payload.job_title.strip(),
        job_description=payload.job_description.strip(),
        required_skills=canonical_req,
        student_skills=canonical_cand,
        total_rounds=payload.total_rounds,
        round_number=1,
        is_completed=False,
        updated_at=now,
    )

    turn = _generate_next_turn(state)
    state.history.add_message(AIMessage(content=turn.question))

    with _SESSIONS_LOCK:
        _evict_expired_sessions(now)
        _SESSIONS[session_id] = state

    return InterviewQuestionResponse(
        session_id=session_id,
        round_number=1,
        total_rounds=state.total_rounds,
        question=turn.question,
        context=turn.context,
        expected_topics=turn.expected_topics,
        is_completed=False,
    )


def respond_to_interview(
    payload: InterviewRespondRequest,
) -> InterviewQuestionResponse:
    """Record the candidate's answer and advance to the next round or complete."""
    with _SESSIONS_LOCK:
        state = _SESSIONS.get(payload.session_id.strip())
        if state is None:
            raise KeyError("Interview session not found or expired")

    answer_text = payload.student_response.strip()
    state.history.add_message(HumanMessage(content=answer_text))
    state.updated_at = time.time()

    # If the candidate just answered the final round, mark session completed
    if state.round_number >= state.total_rounds:
        state.is_completed = True
        closing_msg = (
            "Thank you for walking through all the rounds! That concludes our "
            "mock interview session."
        )
        state.history.add_message(AIMessage(content=closing_msg))
        return InterviewQuestionResponse(
            session_id=state.session_id,
            round_number=state.round_number,
            total_rounds=state.total_rounds,
            question=closing_msg,
            context="Interview completed.",
            expected_topics=[],
            is_completed=True,
        )

    # Otherwise advance the round counter and generate a context-aware follow-up
    state.round_number += 1
    turn = _generate_next_turn(state, previous_answer=answer_text)
    state.history.add_message(AIMessage(content=turn.question))

    return InterviewQuestionResponse(
        session_id=state.session_id,
        round_number=state.round_number,
        total_rounds=state.total_rounds,
        question=turn.question,
        context=turn.context,
        expected_topics=turn.expected_topics,
        is_completed=False,
    )


def get_session_context(session_id: str) -> InterviewSessionState | None:
    """Helper for downstream evaluators to inspect session metadata."""
    with _SESSIONS_LOCK:
        return _SESSIONS.get(session_id.strip())
