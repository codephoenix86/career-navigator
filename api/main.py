from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import get_settings
from middleware.auth import verify_internal_api_key

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    docs_url="/docs" if settings.environment != "production" else None,
    redoc_url=None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", tags=["System"])
async def health_check() -> dict[str, str]:
    return {
        "status": "ok",
        "version": settings.app_version,
    }


@app.get(
    "/ai/ping",
    tags=["System"],
    dependencies=[Depends(verify_internal_api_key)],
)
async def protected_ping() -> dict[str, str]:
    return {"status": "authenticated"}
