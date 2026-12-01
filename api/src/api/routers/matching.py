import asyncio

from fastapi import APIRouter, Depends

from api.middleware.auth import verify_internal_api_key
from api.models.schemas import (
    CandidateMatchRequest,
    CandidateMatchResponse,
    JobIndexRequest,
    JobIndexResponse,
)
from api.services.matcher import index_job_description, match_candidate_to_job

router = APIRouter(
    prefix="/ai",
    tags=["Semantic Candidate Matching"],
    dependencies=[Depends(verify_internal_api_key)],
)


@router.post("/jobs/index", response_model=JobIndexResponse)
async def index_job_endpoint(payload: JobIndexRequest) -> JobIndexResponse:
    return await asyncio.to_thread(index_job_description, payload)


@router.post("/match-candidate", response_model=CandidateMatchResponse)
async def match_candidate_endpoint(
    payload: CandidateMatchRequest,
) -> CandidateMatchResponse:
    return await asyncio.to_thread(match_candidate_to_job, payload)
