"""Admin business logic for user management, role enforcement, and permission auditing."""

import uuid

from fastapi import HTTPException, status
from sqlalchemy import desc, func, or_, select
from sqlalchemy.orm import Session

from app.models.chat import Conversation
from app.models.document import Document, DocumentChunk, DocumentPermission
from app.models.user import User
from app.schemas.admin import (
    AdminDocumentItem,
    AdminOverviewResponse,
    AdminPermissionEntry,
    AdminUserItem,
)
from app.services.dashboard_service import log_activity


def get_admin_overview(db: Session) -> AdminOverviewResponse:
    """Return workspace-wide counts across users, documents, chunks, and shares."""
    total_users = db.execute(select(func.count(User.id))).scalar_one()
    active_users = db.execute(
        select(func.count(User.id)).where(User.is_active.is_(True))
    ).scalar_one()
    admin_count = db.execute(
        select(func.count(User.id)).where(User.role == "admin")
    ).scalar_one()
    total_documents = db.execute(select(func.count(Document.id))).scalar_one()
    total_chunks = db.execute(select(func.count(DocumentChunk.id))).scalar_one()
    total_conversations = db.execute(select(func.count(Conversation.id))).scalar_one()
    total_permissions = db.execute(
        select(func.count(DocumentPermission.id))
    ).scalar_one()

    return AdminOverviewResponse(
        total_users=int(total_users),
        active_users=int(active_users),
        admin_count=int(admin_count),
        total_documents=int(total_documents),
        total_chunks=int(total_chunks),
        total_conversations=int(total_conversations),
        total_permissions=int(total_permissions),
    )


def list_all_users(db: Session, search: str | None = None) -> list[AdminUserItem]:
    """List workspace users with owned document and conversation counts."""
    query = select(User).order_by(desc(User.created_at))
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.where(
            or_(User.full_name.ilike(pattern), User.email.ilike(pattern))
        )

    users = db.execute(query).scalars().all()
    doc_counts = dict(
        db.execute(
            select(Document.owner_id, func.count(Document.id)).group_by(Document.owner_id)
        ).all()
    )
    convo_counts = dict(
        db.execute(
            select(Conversation.user_id, func.count(Conversation.id)).group_by(
                Conversation.user_id
            )
        ).all()
    )

    return [
        AdminUserItem(
            id=u.id,
            full_name=u.full_name,
            email=u.email,
            role=u.role,
            is_active=u.is_active,
            document_count=int(doc_counts.get(u.id, 0)),
            conversation_count=int(convo_counts.get(u.id, 0)),
            created_at=u.created_at,
        )
        for u in users
    ]


def update_user_role(
    db: Session,
    admin_user: User,
    target_user_id: uuid.UUID,
    new_role: str,
) -> AdminUserItem:
    """Update a user's workspace role while preventing admin self-demotion."""
    target = db.execute(
        select(User).where(User.id == target_user_id)
    ).scalar_one_or_none()
    if target is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User nahi mila.",
        )

    if target.id == admin_user.id and new_role != "admin":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Aap apna khud ka Admin role remove nahi kar sakte.",
        )

    target.role = new_role
    log_activity(
        db=db,
        user_id=admin_user.id,
        action="admin_role_updated",
        description=f"Updated {target.email} role to {new_role}.",
        resource_type="admin",
        resource_id=str(target.id),
        commit=False,
    )
    db.commit()
    db.refresh(target)

    doc_count = db.execute(
        select(func.count(Document.id)).where(Document.owner_id == target.id)
    ).scalar_one()
    convo_count = db.execute(
        select(func.count(Conversation.id)).where(Conversation.user_id == target.id)
    ).scalar_one()

    return AdminUserItem(
        id=target.id,
        full_name=target.full_name,
        email=target.email,
        role=target.role,
        is_active=target.is_active,
        document_count=int(doc_count),
        conversation_count=int(convo_count),
        created_at=target.created_at,
    )


def update_user_status(
    db: Session,
    admin_user: User,
    target_user_id: uuid.UUID,
    is_active: bool,
) -> AdminUserItem:
    """Enable or disable a user account while preventing admin self-deactivation."""
    target = db.execute(
        select(User).where(User.id == target_user_id)
    ).scalar_one_or_none()
    if target is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User nahi mila.",
        )

    if target.id == admin_user.id and not is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Aap apna khud ka account deactivate nahi kar sakte.",
        )

    target.is_active = is_active
    state_label = "activated" if is_active else "deactivated"
    log_activity(
        db=db,
        user_id=admin_user.id,
        action="admin_status_updated",
        description=f"{state_label.capitalize()} user {target.email}.",
        resource_type="admin",
        resource_id=str(target.id),
        commit=False,
    )
    db.commit()
    db.refresh(target)

    doc_count = db.execute(
        select(func.count(Document.id)).where(Document.owner_id == target.id)
    ).scalar_one()
    convo_count = db.execute(
        select(func.count(Conversation.id)).where(Conversation.user_id == target.id)
    ).scalar_one()

    return AdminUserItem(
        id=target.id,
        full_name=target.full_name,
        email=target.email,
        role=target.role,
        is_active=target.is_active,
        document_count=int(doc_count),
        conversation_count=int(convo_counts_val(convo_count)),
        created_at=target.created_at,
    )


def convo_counts_val(val: int) -> int:
    return int(val)


def list_all_documents(
    db: Session, search: str | None = None
) -> list[AdminDocumentItem]:
    """List every document in the workspace with owner and share counts."""
    query = (
        select(Document, User.full_name, User.email)
        .join(User, Document.owner_id == User.id)
        .order_by(desc(Document.created_at))
    )
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.where(
            or_(
                Document.title.ilike(pattern),
                Document.filename.ilike(pattern),
                User.email.ilike(pattern),
            )
        )

    rows = db.execute(query).all()
    perm_counts = dict(
        db.execute(
            select(
                DocumentPermission.document_id, func.count(DocumentPermission.id)
            ).group_by(DocumentPermission.document_id)
        ).all()
    )

    return [
        AdminDocumentItem(
            id=doc.id,
            title=doc.title,
            filename=doc.filename,
            file_type=doc.file_type,
            file_size=doc.file_size,
            status=doc.status,
            rag_status=doc.rag_status,
            indexed_chunks=doc.indexed_chunks,
            owner_name=owner_name,
            owner_email=owner_email,
            shared_user_count=int(perm_counts.get(doc.id, 0)),
            created_at=doc.created_at,
        )
        for doc, owner_name, owner_email in rows
    ]


def list_all_permissions(db: Session) -> list[AdminPermissionEntry]:
    """Audit all active shared permissions across the workspace."""
    owner_user = User.__table__.alias("owner_user")
    shared_user = User.__table__.alias("shared_user")

    rows = db.execute(
        select(
            DocumentPermission.id,
            DocumentPermission.document_id,
            Document.filename,
            owner_user.c.email,
            shared_user.c.full_name,
            shared_user.c.email,
            DocumentPermission.access_level,
            DocumentPermission.created_at,
        )
        .join(Document, DocumentPermission.document_id == Document.id)
        .join(owner_user, Document.owner_id == owner_user.c.id)
        .join(shared_user, DocumentPermission.user_id == shared_user.c.id)
        .order_by(desc(DocumentPermission.created_at))
    ).all()

    return [
        AdminPermissionEntry(
            permission_id=r[0],
            document_id=r[1],
            document_filename=r[2],
            owner_email=r[3],
            shared_with_name=r[4],
            shared_with_email=r[5],
            access_level=r[6],
            created_at=r[7],
        )
        for r in rows
    ]


def admin_grant_permission(
    db: Session,
    admin_user: User,
    document_id: uuid.UUID,
    email: str,
    access_level: str,
) -> AdminPermissionEntry:
    """Allow an administrator to grant or update document access for any active user."""
    doc = db.execute(select(Document).where(Document.id == document_id)).scalar_one_or_none()
    if doc is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document nahi mila.",
        )

    owner = db.execute(select(User).where(User.id == doc.owner_id)).scalar_one()
    target = db.execute(
        select(User).where(User.email == email.strip().lower())
    ).scalar_one_or_none()
    if target is None or not target.is_active:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Is email se koi active user account nahi mila.",
        )

    if target.id == doc.owner_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Yeh user already is document ka Owner hai.",
        )

    existing = db.execute(
        select(DocumentPermission).where(
            DocumentPermission.document_id == document_id,
            DocumentPermission.user_id == target.id,
        )
    ).scalar_one_or_none()

    if existing is not None:
        existing.access_level = access_level
        existing.granted_by = admin_user.id
        perm = existing
    else:
        perm = DocumentPermission(
            document_id=document_id,
            user_id=target.id,
            access_level=access_level,
            granted_by=admin_user.id,
        )
        db.add(perm)

    log_activity(
        db=db,
        user_id=admin_user.id,
        action="admin_permission_granted",
        description=f"Granted {access_level} access on {doc.filename} to {target.email}.",
        resource_type="admin",
        resource_id=str(doc.id),
        commit=False,
    )
    db.commit()
    db.refresh(perm)

    return AdminPermissionEntry(
        permission_id=perm.id,
        document_id=doc.id,
        document_filename=doc.filename,
        owner_email=owner.email,
        shared_with_name=target.full_name,
        shared_with_email=target.email,
        access_level=perm.access_level,
        created_at=perm.created_at,
    )


def admin_revoke_permission(
    db: Session,
    admin_user: User,
    permission_id: uuid.UUID,
) -> None:
    """Allow an administrator to revoke any document permission grant."""
    perm = db.execute(
        select(DocumentPermission).where(DocumentPermission.id == permission_id)
    ).scalar_one_or_none()
    if perm is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Permission entry nahi mili.",
        )

    db.delete(perm)
    log_activity(
        db=db,
        user_id=admin_user.id,
        action="admin_permission_revoked",
        description="Revoked a document sharing permission.",
        resource_type="admin",
        resource_id=str(permission_id),
        commit=False,
    )
    db.commit()
