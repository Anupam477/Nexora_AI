"""Pydantic response schemas for the user-isolated Dashboard summary."""

import uuid
from datetime import datetime

from pydantic import BaseModel


class FileTypeBreakdown(BaseModel):
    """Count of accessible documents grouped by format."""

    pdf: int = 0
    docx: int = 0
    xlsx: int = 0


class DocumentStats(BaseModel):
    """Aggregated document metrics for the authenticated user."""

    total_documents: int = 0
    owned_documents: int = 0
    shared_with_me: int = 0
    ready_count: int = 0
    processing_count: int = 0
    pending_count: int = 0
    failed_count: int = 0
    total_size_bytes: int = 0
    by_type: FileTypeBreakdown


class RecentDocumentItem(BaseModel):
    """Compact summary row for recently uploaded/shared documents."""

    id: uuid.UUID
    title: str
    filename: str
    file_type: str
    file_size: int
    status: str
    is_owner: bool
    created_at: datetime


class ActivityItem(BaseModel):
    """Recent workspace activity entry."""

    id: uuid.UUID
    action: str
    description: str
    resource_type: str | None = None
    created_at: datetime


class DashboardSummaryResponse(BaseModel):
    """Complete Dashboard payload returned by GET /api/v1/dashboard/summary."""

    user_name: str
    user_role: str
    stats: DocumentStats
    recent_documents: list[RecentDocumentItem]
    recent_activity: list[ActivityItem]
