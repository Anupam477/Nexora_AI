"""Shared document access filters and permission management helpers."""

from collections.abc import Sequence
import uuid

from fastapi import HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.models.document import Document, DocumentPermission
from app.models.user import User


def accessible_document_filter(user_id: uuid.UUID):
    """Return SQLAlchemy filter matching documents owned by or shared with a user."""
    shared_doc_ids = select(DocumentPermission.document_id).where(
        DocumentPermission.user_id == user_id
    )
    return or_(
        Document.owner_id == user_id,
        Document.id.in_(shared_doc_ids),
    )


def indexed_document_filters(
    user_id: uuid.UUID,
    document_ids: Sequence[uuid.UUID] | None = None,
) -> list:
    """Return filters for accessible documents ready and indexed in pgvector."""
    filters = [
        accessible_document_filter(user_id),
        Document.status == "ready",
        Document.rag_status == "indexed",
    ]
    if document_ids:
        filters.append(Document.id.in_(document_ids))
    return filters


def get_active_user_by_email(db: Session, email: str) -> User:
    """Load an active user by normalized email or raise HTTP 404."""
    normalized_email = email.strip().lower()
    user = db.execute(select(User).where(User.email == normalized_email)).scalar_one_or_none()
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No active user account found for that email address.",
        )
    return user


def upsert_document_permission(
    db: Session,
    *,
    document: Document,
    target_user: User,
    access_level: str,
    granted_by: uuid.UUID,
    owner_error_detail: str,
) -> DocumentPermission:
    """Create or update a document sharing permission (caller commits)."""
    if target_user.id == document.owner_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=owner_error_detail,
        )

    existing = db.execute(
        select(DocumentPermission).where(
            DocumentPermission.document_id == document.id,
            DocumentPermission.user_id == target_user.id,
        )
    ).scalar_one_or_none()

    if existing is not None:
        existing.access_level = access_level
        existing.granted_by = granted_by
        return existing

    perm = DocumentPermission(
        document_id=document.id,
        user_id=target_user.id,
        access_level=access_level,
        granted_by=granted_by,
    )
    db.add(perm)
    return perm
