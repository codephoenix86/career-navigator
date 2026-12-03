from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from api.config import get_settings
from api.middleware.auth import verify_internal_api_key
from api.middleware.rate_limit import limiter
from api.routers.analysis import router as analysis_router
from api.routers.interview import router as interview_router
from api.routers.matching import router as matching_router
from api.routers.recommendations import router as recommendations_router
from api.routers.skills import router as skills_router
from api.services.vector_store import init_collections

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_collections()
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    lifespan=lifespan,
    docs_url="/docs" if settings.environment != "production" else None,
    redoc_url=None,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(skills_router)
app.include_router(analysis_router)
app.include_router(matching_router)
app.include_router(recommendations_router)
app.include_router(interview_router)


@app.get("/health", tags=["System"])
async def health_check() -> dict[str, str]:
    return {
        "status": "ok",
        "version": settings.app_version,
    }


@app.get(
    "/ai/status",
    tags=["System"],
    dependencies=[Depends(verify_internal_api_key)],
)
async def ai_status() -> dict[str, object]:
    collections = init_collections()
    return {
        "status": "ready",
        "gemini_model": settings.gemini_model,
        "gemini_configured": bool(settings.google_api_key.strip()),
        "embedding_model": settings.embedding_model,
        "chroma_collections": collections,
    }
