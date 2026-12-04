from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "Career Navigator AI Service"
    app_version: str = "1.0.0"
    environment: str = "development"
    port: int = 8000

    ai_service_api_key: str = "change-me-to-a-strong-internal-secret"
    allowed_origins: str = "http://localhost:5000,http://localhost:8080"

    google_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    # Gemini embedding API (no local model, so the service fits in ~300 MB RAM).
    embedding_model: str = "gemini-embedding-001"
    embedding_dimensions: int = 768
    chroma_persist_dir: str = "./chroma_data"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origins(self) -> list[str]:
        return [
            origin.strip()
            for origin in self.allowed_origins.split(",")
            if origin.strip()
        ]


@lru_cache
def get_settings() -> Settings:
    return Settings()
