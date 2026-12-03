import asyncio

from fastapi import APIRouter, Depends, HTTPException

from api.middleware.auth import verify_internal_api_key
from api.models.schemas import (
    InterviewQuestionResponse,
    InterviewRespondRequest,
    InterviewStartRequest,
)
from api.services.interview_engine import (
    respond_to_interview,
    start_interview_session,
)

router = APIRouter(
    prefix="/ai/interview",
    tags=["Mock Interview Engine"],
    dependencies=[Depends(verify_internal_api_key)],
)


@router.post("/start", response_model=InterviewQuestionResponse)
async def start_interview_endpoint(
    payload: InterviewStartRequest,
) -> InterviewQuestionResponse:
    return await asyncio.to_thread(start_interview_session, payload)


@router.post("/respond", response_model=InterviewQuestionResponse)
async def respond_interview_endpoint(
    payload: InterviewRespondRequest,
) -> InterviewQuestionResponse:
    try:
        return await asyncio.to_thread(respond_to_interview, payload)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
