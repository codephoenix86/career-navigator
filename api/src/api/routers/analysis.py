from fastapi import APIRouter, Depends

from api.middleware.auth import verify_internal_api_key
from api.models.schemas import (
    MarketSkillsRequest,
    MarketSkillsResponse,
    SkillGapRequest,
    SkillGapResponse,
)
from api.services.gap_analyzer import analyze_skill_gap
from api.services.market_analyzer import analyze_market_skills

router = APIRouter(
    prefix="/ai",
    tags=["Skill-Gap & Market Analysis"],
    dependencies=[Depends(verify_internal_api_key)],
)


@router.post("/skill-gap", response_model=SkillGapResponse)
async def skill_gap_endpoint(payload: SkillGapRequest) -> SkillGapResponse:
    return analyze_skill_gap(payload)


@router.post("/market-skills", response_model=MarketSkillsResponse)
async def market_skills_endpoint(payload: MarketSkillsRequest) -> MarketSkillsResponse:
    return analyze_market_skills(payload)
