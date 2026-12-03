import asyncio

from fastapi import APIRouter, Depends

from api.middleware.auth import verify_internal_api_key
from api.models.schemas import (
    CourseRecommendationRequest,
    CourseRecommendationResponse,
)
from api.services.recommender import recommend_courses

router = APIRouter(
    prefix="/ai",
    tags=["Course Recommendations"],
    dependencies=[Depends(verify_internal_api_key)],
)


@router.post("/recommend-courses", response_model=CourseRecommendationResponse)
async def recommend_courses_endpoint(
    payload: CourseRecommendationRequest,
) -> CourseRecommendationResponse:
    return await asyncio.to_thread(recommend_courses, payload)
