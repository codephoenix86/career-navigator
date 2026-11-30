from functools import lru_cache
from typing import TypeVar

from langchain_google_genai import ChatGoogleGenerativeAI
from pydantic import BaseModel

from api.config import get_settings

SchemaT = TypeVar("SchemaT", bound=BaseModel)


class LLMConfigurationError(RuntimeError):
    """Raised when GOOGLE_API_KEY is missing for an LLM-backed operation."""


@lru_cache
def get_gemini_llm(temperature: float = 0.1) -> ChatGoogleGenerativeAI:
    settings = get_settings()
    if not settings.google_api_key.strip():
        raise LLMConfigurationError(
            "GOOGLE_API_KEY is not configured in the environment."
        )

    return ChatGoogleGenerativeAI(
        model=settings.gemini_model,
        google_api_key=settings.google_api_key,
        temperature=temperature,
        max_retries=2,
    )


def get_structured_llm(
    schema: type[SchemaT],
    temperature: float = 0.1,
):
    """Return a Gemini runnable bound to a strict Pydantic output schema."""
    llm = get_gemini_llm(temperature=temperature)
    return llm.with_structured_output(schema)


def get_interview_llm() -> ChatGoogleGenerativeAI:
    """Return a higher-temperature Gemini client for multi-turn interviews."""
    return get_gemini_llm(temperature=0.6)
