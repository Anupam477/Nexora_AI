"""Application configuration loaded safely from environment variables."""

from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Centralized backend settings parsed from .env and OS environment."""

    APP_NAME: str = "Nexora AI"
    APP_VERSION: str = "0.1.0"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True

    # Comma-separated frontend URLs jinko backend API access allowed hai
    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"

    # PostgreSQL + pgvector connection string
    DATABASE_URL: str = (
        "postgresql+psycopg://nexora_user:nexora_password_change_me@localhost:5432/nexora_ai"
    )

    # JWT & Cookie Authentication settings
    JWT_SECRET_KEY: str = "nexora-dev-secret-change-in-production-32chars-min"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 hours
    AUTH_COOKIE_NAME: str = "nexora_access_token"
    AUTH_COOKIE_SECURE: bool = False

    # Document Upload & Storage settings
    UPLOAD_DIR: str = "uploads"
    MAX_UPLOAD_SIZE_MB: int = 20

    # Google Gemini API & RAG settings (Phase 7+)
    GEMINI_API_KEY: str = ""
    GEMINI_EMBEDDING_MODEL: str = "gemini-embedding-001"
    GEMINI_CHAT_MODEL: str = "gemini-3.5-flash-lite"
    EMBEDDING_DIMENSION: int = 768
    RAG_CHUNK_SIZE: int = 900
    RAG_CHUNK_OVERLAP: int = 150
    RAG_TOP_K: int = 5
    RAG_MIN_SIMILARITY_SCORE: float = 0.25

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        """Parse comma-separated CORS origins into a clean list."""
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def max_upload_size_bytes(self) -> int:
        """Convert MAX_UPLOAD_SIZE_MB into bytes for upload validation."""
        return self.MAX_UPLOAD_SIZE_MB * 1024 * 1024

    def validate_runtime_security(self) -> list[str]:
        """Production environment mein insecure defaults detect karein."""
        warnings: list[str] = []
        if self.ENVIRONMENT.strip().lower() == "production":
            weak_markers = ("replace_with", "change", "dev-secret", "example")
            secret_lower = self.JWT_SECRET_KEY.lower()
            if len(self.JWT_SECRET_KEY) < 32 or any(m in secret_lower for m in weak_markers):
                raise RuntimeError(
                    "Production startup blocked: JWT_SECRET_KEY strong (32+ chars) aur non-default hona chahiye."
                )
            if not self.AUTH_COOKIE_SECURE:
                warnings.append("AUTH_COOKIE_SECURE=false hai; HTTPS production mein true set karein.")
            if "*" in self.cors_origin_list:
                warnings.append("CORS_ORIGINS mein wildcard '*' avoid karein.")
        return warnings


@lru_cache
def get_settings() -> Settings:
    """Return cached Settings instance taaki .env baar-baar disk se na padhna pade."""
    return Settings()
