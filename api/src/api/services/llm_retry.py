import logging
from typing import Any, TypeVar

from langchain_core.runnables import Runnable
from tenacity import (
    before_sleep_log,
    retry,
    retry_if_exception,
    stop_after_attempt,
    wait_exponential_jitter,
)

logger = logging.getLogger(__name__)
T = TypeVar("T")

_RETRYABLE_STATUS_CODES = {429, 500, 502, 503, 504}
_RETRYABLE_KEYWORDS = (
    "429",
    "resourceexhausted",
    "resource_exhausted",
    "quota",
    "rate limit",
    "too many requests",
    "service unavailable",
    "deadline exceeded",
    "timeout",
    "temporarily unavailable",
)


def _is_retryable_gemini_error(exc: BaseException) -> bool:
    status = getattr(exc, "status_code", None) or getattr(exc, "code", None)
    if isinstance(status, int) and status in _RETRYABLE_STATUS_CODES:
        return True

    msg = f"{type(exc).__name__}: {exc}".lower()
    return any(keyword in msg for keyword in _RETRYABLE_KEYWORDS)


@retry(
    reraise=True,
    stop=stop_after_attempt(3),
    wait=wait_exponential_jitter(initial=1.0, max=10.0, jitter=0.5),
    retry=retry_if_exception(_is_retryable_gemini_error),
    before_sleep=before_sleep_log(logger, logging.WARNING),
)
def invoke_chain_with_retry(
    chain: Runnable[dict[str, Any], T],
    inputs: dict[str, Any],
) -> T:
    """Invoke a LangChain runnable with exponential backoff on 429/503 errors."""
    return chain.invoke(inputs)
