import asyncio

from fastapi import APIRouter, Depends, HTTPException, Request, status

from api.middleware.auth import verify_internal_api_key
from api.middleware.rate_limit import limiter
from api.models.schemas import (
    AssessmentGenerateRequest,
    AssessmentGenerateResponse,
    ResumeParseRequest,
    ResumeParseResponse,
    SkillExtractRequest,
    SkillExtractResponse,
)
from api.services.assessment_generator import generate_assessment_mcqs
from api.services.resume_parser import ResumeParseError, extract_resume_text
from api.services.skill_extractor import (
    extract_skills_from_text,
    parse_resume_with_llm,
)

router = APIRouter(
    prefix="/ai",
    tags=["Skills & Resume Parsing"],
    dependencies=[Depends(verify_internal_api_key)],
)


@router.post("/parse-resume", response_model=ResumeParseResponse)
async def parse_resume_endpoint(
    payload: ResumeParseRequest,
) -> ResumeParseResponse:
    try:
        raw_text = await extract_resume_text(
            filename=payload.filename,
            file_base64=payload.file_base64,
            file_url=payload.file_url,
        )
    except ResumeParseError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    return await parse_resume_with_llm(raw_text)


@router.post("/extract-skills", response_model=SkillExtractResponse)
async def extract_skills_endpoint(
    payload: SkillExtractRequest,
) -> SkillExtractResponse:
    skills = await extract_skills_from_text(payload.text)
    return SkillExtractResponse(skills=skills)


@router.post("/generate-assessment", response_model=AssessmentGenerateResponse)
@limiter.limit("10/minute")
async def generate_assessment_endpoint(
    request: Request,
    payload: AssessmentGenerateRequest,
) -> AssessmentGenerateResponse:
    return await asyncio.to_thread(generate_assessment_mcqs, payload)
