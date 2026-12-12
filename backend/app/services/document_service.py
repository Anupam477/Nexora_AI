"""Business logic for document upload, background extraction, listing, deletion, and sharing."""

import uuid
from pathlib import Path

from fastapi import HTTPException, status
from sqlalchemy import delete, desc, or_, select
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.models.document import Document, DocumentPage, DocumentPermission
from app.models.user import User
from app.rag.extractors import (
    DocumentExtractionError,
    extract_pages_from_bytes,
    validate_upload_file,
)
from app.rag.retriever import index_document_chunks
from app.schemas.document import (
    DocumentDetailResponse,
    DocumentPagePreview,
    DocumentPermissionResponse,
    DocumentResponse,
    DocumentStatusResponse,
)
from app.services.dashboard_service import log_activity
from app.services.storage_service import (
    delete_document_file,
    read_document_bytes,
    save_document_bytes,
)


def _get_accessible_document(
    db: Session,
    document_id: uuid.UUID,
    current_user: User,
    require_owner: bool = False,
    require_edit: bool = False,
) -> tuple[Document, bool, str]:
    """Load a document and strictly verify caller access permissions."""
    doc = db.execute(select(Document).where(Document.id == document_id)).scalar_one_or_none()
    if doc is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document nahi mila.",
        )

    is_owner = doc.owner_id == current_user.id
    if is_owner:
        return doc, True, "owner"

    if require_owner:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Sirf document owner yeh action perform kar sakta hai.",
        )

    perm = db.execute(
        select(DocumentPermission).where(
            DocumentPermission.document_id == document_id,
            DocumentPermission.user_id == current_user.id,
        )
    ).scalar_one_or_none()

    if perm is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Aapke paas is document ko access karne ki permission nahi hai.",
        )

    if require_edit and perm.access_level != "editor":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Is action ke liye editor ya owner access chahiye.",
        )

    return doc, False, perm.access_level


def _to_document_response(
    doc: Document,
    owner_name: str,
    is_owner: bool,
    access_level: str,
) -> DocumentResponse:
    """Map Document ORM object to API response schema."""
    return DocumentResponse(
        id=doc.id,
        owner_id=doc.owner_id,
        owner_name=owner_name,
        title=doc.title,
        filename=doc.filename,
        file_type=doc.file_type,
        file_size=doc.file_size,
        status=doc.status,
        error_message=doc.error_message,
        total_pages=doc.total_pages,
        rag_status=doc.rag_status,
        indexed_chunks=doc.indexed_chunks,
        rag_error=doc.rag_error,
        is_owner=is_owner,
        access_level=access_level,
        created_at=doc.created_at,
        updated_at=doc.updated_at,
    )


def create_uploaded_document(
    db: Session,
    current_user: User,
    filename: str | None,
    content_type: str | None,
    content: bytes,
    custom_title: str | None = None,
) -> DocumentResponse:
    """Validate, persist file bytes, and register a pending Document record."""
    settings = get_settings()
    file_type = validate_upload_file(
        filename=filename,
        content_type=content_type,
        content=content,
        max_size_bytes=settings.max_upload_size_bytes,
    )

    safe_name, storage_path = save_document_bytes(
        owner_id=current_user.id,
        original_filename=filename or "document",
        content=content,
    )

    resolved_title = (custom_title or "").strip() or Path(safe_name).stem or safe_name
    doc = Document(
        owner_id=current_user.id,
        title=resolved_title[:255],
        filename=safe_name,
        file_type=file_type,
        file_size=len(content),
        storage_path=storage_path,
        status="pending",
        total_pages=0,
    )
    db.add(doc)
    db.flush()

    log_activity(
        db=db,
        user_id=current_user.id,
        action="document_uploaded",
        description=f"Uploaded {safe_name} ({file_type.upper()}).",
        resource_type="document",
        resource_id=str(doc.id),
        commit=False,
    )
    db.commit()
    db.refresh(doc)

    return _to_document_response(
        doc=doc,
        owner_name=current_user.full_name,
        is_owner=True,
        access_level="owner",
    )


def run_document_extraction(
    document_id: uuid.UUID,
    session_factory: sessionmaker[Session] = SessionLocal,
) -> None:
    """Background worker that extracts page/sheet text and updates document status."""
    with session_factory() as db:
        doc = db.execute(
            select(Document).where(Document.id == document_id)
        ).scalar_one_or_none()
        if doc is None:
            return

        doc.status = "processing"
        doc.error_message = None
        db.commit()

        try:
            raw_bytes = read_document_bytes(doc.storage_path)
            pages = extract_pages_from_bytes(doc.file_type, raw_bytes)

            db.execute(
                delete(DocumentPage).where(DocumentPage.document_id == doc.id)
            )
            for page in pages:
                db.add(
                    DocumentPage(
                        document_id=doc.id,
                        page_number=page.page_number,
                        sheet_name=page.sheet_name,
                        content=page.content,
                        char_count=len(page.content),
                    )
                )

            doc.status = "ready"
            doc.total_pages = len(pages)
            doc.error_message = None
            db.commit()

            # Phase 7: Extract complete hone ke baad automatic chunking + Gemini embedding indexing
            index_document_chunks(db=db, document_id=doc.id)
        except DocumentExtractionError as exc:
            db.rollback()
            failed_doc = db.execute(
                select(Document).where(Document.id == document_id)
            ).scalar_one_or_none()
            if failed_doc:
                failed_doc.status = "failed"
                failed_doc.error_message = str(exc)
                db.commit()
        except Exception as exc:
            db.rollback()
            failed_doc = db.execute(
                select(Document).where(Document.id == document_id)
            ).scalar_one_or_none()
            if failed_doc:
                failed_doc.status = "failed"
                failed_doc.error_message = f"Unexpected processing error ({exc.__class__.__name__})."
                db.commit()


def list_accessible_documents(
    db: Session,
    current_user: User,
    search: str | None = None,
    file_type: str | None = None,
    status_filter: str | None = None,
    scope: str = "all",
) -> list[DocumentResponse]:
    """List documents owned by or shared with current_user with optional filters."""
    shared_rows = db.execute(
        select(DocumentPermission.document_id, DocumentPermission.access_level).where(
            DocumentPermission.user_id == current_user.id
        )
    ).all()
    shared_map = {row[0]: row[1] for row in shared_rows}

    query = select(Document, User.full_name).join(
        User, Document.owner_id == User.id
    )

    if scope == "owned":
        query = query.where(Document.owner_id == current_user.id)
    elif scope == "shared":
        if not shared_map:
            return []
        query = query.where(Document.id.in_(shared_map.keys()))
    else:
        if shared_map:
            query = query.where(
                or_(
                    Document.owner_id == current_user.id,
                    Document.id.in_(shared_map.keys()),
                )
            )
        else:
            query = query.where(Document.owner_id == current_user.id)

    if file_type and file_type in {"pdf", "docx", "xlsx"}:
        query = query.where(Document.file_type == file_type)
    if status_filter and status_filter in {"pending", "processing", "ready", "failed"}:
        query = query.where(Document.status == status_filter)
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.where(
            or_(Document.title.ilike(pattern), Document.filename.ilike(pattern))
        )

    rows = db.execute(query.order_by(desc(Document.created_at))).all()

    results: list[DocumentResponse] = []
    for doc, owner_name in rows:
        is_owner = doc.owner_id == current_user.id
        access_level = "owner" if is_owner else shared_map.get(doc.id, "viewer")
        results.append(
            _to_document_response(
                doc=doc,
                owner_name=owner_name,
                is_owner=is_owner,
                access_level=access_level,
            )
        )
    return results


def get_document_detail(
    db: Session,
    current_user: User,
    document_id: uuid.UUID,
) -> DocumentDetailResponse:
    """Fetch document metadata plus extracted pages for preview."""
    doc, is_owner, access_level = _get_accessible_document(db, document_id, current_user)
    owner_name = (
        db.execute(select(User.full_name).where(User.id == doc.owner_id)).scalar_one_or_none()
        or "Unknown"
    )
    pages = db.execute(
        select(DocumentPage)
        .where(DocumentPage.document_id == doc.id)
        .order_by(DocumentPage.page_number)
    ).scalars().all()

    return DocumentDetailResponse(
        **_to_document_response(doc, owner_name, is_owner, access_level).model_dump(),
        pages=[
            DocumentPagePreview(
                page_number=p.page_number,
                sheet_name=p.sheet_name,
                content=p.content,
                char_count=p.char_count,
            )
            for p in pages
        ],
    )


def get_document_status(
    db: Session,
    current_user: User,
    document_id: uuid.UUID,
) -> DocumentStatusResponse:
    """Return lightweight extraction status for polling."""
    doc, _, _ = _get_accessible_document(db, document_id, current_user)
    return DocumentStatusResponse(
        id=doc.id,
        status=doc.status,
        total_pages=doc.total_pages,
        error_message=doc.error_message,
        updated_at=doc.updated_at,
    )


def mark_document_for_reprocess(
    db: Session,
    current_user: User,
    document_id: uuid.UUID,
) -> DocumentStatusResponse:
    """Reset status to pending before re-running text extraction."""
    doc, _, _ = _get_accessible_document(
        db, document_id, current_user, require_edit=True
    )
    doc.status = "pending"
    doc.error_message = None
    db.commit()
    db.refresh(doc)
    return DocumentStatusResponse(
        id=doc.id,
        status=doc.status,
        total_pages=doc.total_pages,
        error_message=doc.error_message,
        updated_at=doc.updated_at,
    )


def delete_user_document(
    db: Session,
    current_user: User,
    document_id: uuid.UUID,
) -> None:
    """Delete an owned document from disk and PostgreSQL."""
    doc, _, _ = _get_accessible_document(
        db, document_id, current_user, require_owner=True
    )
    storage_path = doc.storage_path
    filename = doc.filename

    db.delete(doc)
    log_activity(
        db=db,
        user_id=current_user.id,
        action="document_deleted",
        description=f"Deleted document {filename}.",
        resource_type="document",
        resource_id=str(document_id),
        commit=False,
    )
    db.commit()
    delete_document_file(storage_path)


def list_document_permissions(
    db: Session,
    current_user: User,
    document_id: uuid.UUID,
) -> list[DocumentPermissionResponse]:
    """List users granted shared access to an owned document."""
    _get_accessible_document(db, document_id, current_user, require_owner=True)

    rows = db.execute(
        select(DocumentPermission, User)
        .join(User, DocumentPermission.user_id == User.id)
        .where(DocumentPermission.document_id == document_id)
        .order_by(desc(DocumentPermission.created_at))
    ).all()

    return [
        DocumentPermissionResponse(
            id=perm.id,
            document_id=perm.document_id,
            user_id=target_user.id,
            user_name=target_user.full_name,
            user_email=target_user.email,
            access_level=perm.access_level,
            created_at=perm.created_at,
        )
        for perm, target_user in rows
    ]


def grant_document_permission(
    db: Session,
    current_user: User,
    document_id: uuid.UUID,
    email: str,
    access_level: str,
) -> DocumentPermissionResponse:
    """Share an owned document with another active workspace user."""
    doc, _, _ = _get_accessible_document(
        db, document_id, current_user, require_owner=True
    )
    normalized_email = email.strip().lower()

    target_user = db.execute(
        select(User).where(User.email == normalized_email)
    ).scalar_one_or_none()
    if target_user is None or not target_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Is email se koi active user account nahi mila.",
        )

    if target_user.id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Aap khud is document ke Owner hain — alag permission ki zaroorat nahi.",
        )

    existing = db.execute(
        select(DocumentPermission).where(
            DocumentPermission.document_id == document_id,
            DocumentPermission.user_id == target_user.id,
        )
    ).scalar_one_or_none()

    if existing is not None:
        existing.access_level = access_level
        existing.granted_by = current_user.id
        perm = existing
    else:
        perm = DocumentPermission(
            document_id=document_id,
            user_id=target_user.id,
            access_level=access_level,
            granted_by=current_user.id,
        )
        db.add(perm)

    log_activity(
        db=db,
        user_id=current_user.id,
        action="document_shared",
        description=f"Shared {doc.filename} with {target_user.email} ({access_level}).",
        resource_type="document",
        resource_id=str(doc.id),
        commit=False,
    )
    db.commit()
    db.refresh(perm)

    return DocumentPermissionResponse(
        id=perm.id,
        document_id=perm.document_id,
        user_id=target_user.id,
        user_name=target_user.full_name,
        user_email=target_user.email,
        access_level=perm.access_level,
        created_at=perm.created_at,
    )


def revoke_document_permission(
    db: Session,
    current_user: User,
    document_id: uuid.UUID,
    permission_id: uuid.UUID,
) -> None:
    """Revoke a previously granted document permission."""
    _get_accessible_document(db, document_id, current_user, require_owner=True)

    perm = db.execute(
        select(DocumentPermission).where(
            DocumentPermission.id == permission_id,
            DocumentPermission.document_id == document_id,
        )
    ).scalar_one_or_none()
    if perm is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Permission entry nahi mili.",
        )

    db.delete(perm)
    db.commit()
