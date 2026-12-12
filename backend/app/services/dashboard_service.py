"""Business logic for activity logging and permission-filtered Dashboard statistics."""

import uuid

from sqlalchemy import desc, or_, select
from sqlalchemy.orm import Session

from app.models.activity import ActivityLog
from app.models.document import Document, DocumentPermission
from app.models.user import User
from app.schemas.dashboard import (
    ActivityItem,
    DashboardSummaryResponse,
    DocumentStats,
    FileTypeBreakdown,
    RecentDocumentItem,
)


def log_activity(
    db: Session,
    user_id: uuid.UUID,
    action: str,
    description: str,
    resource_type: str | None = None,
    resource_id: str | None = None,
    commit: bool = True,
) -> ActivityLog:
    """Persist a user-scoped activity log entry cleanly for Dashboard & Analytics."""
    entry = ActivityLog(
        user_id=user_id,
        action=action,
        description=description,
        resource_type=resource_type,
        resource_id=resource_id,
    )
    db.add(entry)
    if commit:
        db.commit()
        db.refresh(entry)
    return entry


def get_dashboard_summary(db: Session, current_user: User) -> DashboardSummaryResponse:
    """Aggregate real document counts and recent activity strictly for current_user."""
    shared_doc_ids = select(DocumentPermission.document_id).where(
        DocumentPermission.user_id == current_user.id
    )
    accessible_docs = db.execute(
        select(Document)
        .where(
            or_(
                Document.owner_id == current_user.id,
                Document.id.in_(shared_doc_ids),
            )
        )
        .order_by(desc(Document.created_at))
    ).scalars().all()

    owned_count = 0
    shared_count = 0
    ready_count = 0
    processing_count = 0
    pending_count = 0
    failed_count = 0
    total_size = 0
    type_counts = {"pdf": 0, "docx": 0, "xlsx": 0}

    for doc in accessible_docs:
        if doc.owner_id == current_user.id:
            owned_count += 1
        else:
            shared_count += 1

        if doc.status == "ready":
            ready_count += 1
        elif doc.status == "processing":
            processing_count += 1
        elif doc.status == "pending":
            pending_count += 1
        elif doc.status == "failed":
            failed_count += 1

        total_size += int(doc.file_size or 0)
        normalized_type = (doc.file_type or "").lower()
        if normalized_type in type_counts:
            type_counts[normalized_type] += 1

    recent_docs = [
        RecentDocumentItem(
            id=doc.id,
            title=doc.title,
            filename=doc.filename,
            file_type=doc.file_type,
            file_size=doc.file_size,
            status=doc.status,
            is_owner=(doc.owner_id == current_user.id),
            created_at=doc.created_at,
        )
        for doc in accessible_docs[:5]
    ]

    activity_rows = db.execute(
        select(ActivityLog)
        .where(ActivityLog.user_id == current_user.id)
        .order_by(desc(ActivityLog.created_at))
        .limit(8)
    ).scalars().all()

    recent_activity = [
        ActivityItem(
            id=item.id,
            action=item.action,
            description=item.description,
            resource_type=item.resource_type,
            created_at=item.created_at,
        )
        for item in activity_rows
    ]

    return DashboardSummaryResponse(
        user_name=current_user.full_name,
        user_role=current_user.role,
        stats=DocumentStats(
            total_documents=len(accessible_docs),
            owned_documents=owned_count,
            shared_with_me=shared_count,
            ready_count=ready_count,
            processing_count=processing_count,
            pending_count=pending_count,
            failed_count=failed_count,
            total_size_bytes=total_size,
            by_type=FileTypeBreakdown(**type_counts),
        ),
        recent_documents=recent_docs,
        recent_activity=recent_activity,
    )
