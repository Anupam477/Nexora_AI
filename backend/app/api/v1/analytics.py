"""Protected Analytics API endpoints for usage statistics and AI performance."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.analytics import AnalyticsOverviewResponse
from app.services.analytics_service import get_user_analytics

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/overview", response_model=AnalyticsOverviewResponse)
def read_analytics_overview(
    days: int = Query(default=14, ge=7, le=30),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AnalyticsOverviewResponse:
    """Return usage statistics, AI grounding rate, latency, and citation insights."""
    return get_user_analytics(db=db, current_user=current_user, days=days)
