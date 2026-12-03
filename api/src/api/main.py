import logging
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Response
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from starlette.concurrency import run_in_threadpool

from api.config import get_settings
from api.middleware.auth import verify_internal_api_key
from api.middleware.rate_limit import limiter
from api.routers.analysis import router as analysis_router
from api.routers.interview import router as interview_router
from api.routers.matching import router as matching_router
from api.routers.recommendations import router as recommendations_router
from api.routers.skills import router as skills_router
from api.services.embeddings import embed_text
from api.services.vector_store import get_collection, init_collections

settings = get_settings()
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        init_collections()
    except Exception:
        logger.exception("Vector database initialization failed")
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
async def health_check(response: Response) -> dict[str, object]:
    services: dict[str, object] = {"api": {"status": "up"}}

    try:
        collection_names = await run_in_threadpool(init_collections)
        collection_counts = await run_in_threadpool(
            lambda: {name: get_collection(name).count() for name in collection_names}
        )
        services["vector_database"] = {
            "status": "up",
            "engine": "ChromaDB",
            "persist_directory": settings.chroma_persist_dir,
            "collections": collection_counts,
        }
        vector_database_ready = True
    except Exception as error:
        logger.exception("Vector database health check failed")
        services["vector_database"] = {
            "status": "down",
            "engine": "ChromaDB",
            "error": type(error).__name__,
        }
        vector_database_ready = False

    try:
        embedding = await run_in_threadpool(embed_text, "Career Navigator health check")
        services["embedding_model"] = {
            "status": "up" if embedding else "down",
            "name": settings.embedding_model,
            "dimensions": len(embedding),
        }
        embedding_model_ready = bool(embedding)
    except Exception as error:
        logger.exception("Embedding model health check failed")
        services["embedding_model"] = {
            "status": "down",
            "name": settings.embedding_model,
            "error": type(error).__name__,
        }
        embedding_model_ready = False

    generative_model_configured = bool(settings.google_api_key.strip())
    services["generative_model"] = {
        "status": "configured" if generative_model_configured else "not_configured",
        "provider": "Google Gemini",
        "name": settings.gemini_model,
        "required": False,
        "connectivity": "not_checked",
    }

    core_services_ready = vector_database_ready and embedding_model_ready
    status = (
        "unhealthy"
        if not core_services_ready
        else "healthy"
        if generative_model_configured
        else "degraded"
    )
    response.status_code = 200 if core_services_ready else 503

    return {
        "status": status,
        "version": settings.app_version,
        "services": services,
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
