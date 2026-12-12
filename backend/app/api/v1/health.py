"""Health check endpoint for Nexora AI API and database diagnostics."""

from fastapi import APIRouter

from app.core.config import get_settings
from app.core.database import check_database_health

router = APIRouter(tags=["Health"])


@router.get("/health")
def health_check() -> dict[str, object]:
    """Return backend service status and PostgreSQL + pgvector readiness."""
    settings = get_settings()
    db_status = check_database_health()

    return {
        "status": "ok",
        "app_name": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "environment": settings.ENVIRONMENT,
        "gemini_configured": bool(settings.GEMINI_API_KEY.strip()),
        "database": db_status,
    }
