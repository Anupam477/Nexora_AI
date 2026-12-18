"""Document upload, extraction preview, deletion, status, and permission endpoints."""

import uuid

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    UploadFile,
    status,
)
from sqlalchemy.orm import Session, sessionmaker

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.database import get_db, get_session_factory
from app.core.rate_limit import rate_limit_upload
from app.models.user import User
from app.schemas.document import (
    DocumentDetailResponse,
    DocumentPermissionResponse,
    DocumentResponse,
    DocumentStatusResponse,
    ShareDocumentRequest,
)
from app.services.document_service import (
    create_uploaded_document,
    delete_user_document,
    get_document_detail,
    get_document_status,
    grant_document_permission,
    list_accessible_documents,
    list_document_permissions,
    mark_document_for_reprocess,
    revoke_document_permission,
)
from app.services.queue_service import enqueue_document_extraction

router = APIRouter(prefix="/documents", tags=["Documents"])


@router.post(
    "/upload",
    response_model=DocumentResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit_upload)],
)
async def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    title: str | None = Form(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    session_factory: sessionmaker[Session] = Depends(get_session_factory),
) -> DocumentResponse:
    """Upload a PDF, DOCX, or XLSX file and queue background text extraction."""
    # Read up to max_bytes + 1 to protect server memory from oversized uploads.
    settings = get_settings()
    max_bytes = settings.max_upload_size_bytes
    content = await file.read(max_bytes + 1)
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail=f"File size exceeds the {settings.MAX_UPLOAD_SIZE_MB} MB limit.",
        )

    created = create_uploaded_document(
        db=db,
        current_user=current_user,
        filename=file.filename,
        content_type=file.content_type,
        content=content,
        custom_title=title,
    )
    enqueue_document_extraction(created.id, background_tasks, session_factory)
    return created


@router.get("", response_model=list[DocumentResponse])
def list_documents(
    search: str | None = Query(default=None),
    file_type: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    scope: str = Query(default="all"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[DocumentResponse]:
    """List documents owned by or shared with the authenticated user."""
    return list_accessible_documents(
        db=db,
        current_user=current_user,
        search=search,
        file_type=file_type,
        status_filter=status_filter,
        scope=scope,
    )


@router.get("/{document_id}", response_model=DocumentDetailResponse)
def get_document(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentDetailResponse:
    """Return document metadata and extracted page/sheet text."""
    return get_document_detail(db=db, current_user=current_user, document_id=document_id)


@router.get("/{document_id}/status", response_model=DocumentStatusResponse)
def read_document_status(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentStatusResponse:
    """Check current extraction status for a document."""
    return get_document_status(db=db, current_user=current_user, document_id=document_id)


@router.post(
    "/{document_id}/reprocess",
    response_model=DocumentStatusResponse,
    dependencies=[Depends(rate_limit_upload)],
)
def reprocess_document(
    document_id: uuid.UUID,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    session_factory: sessionmaker[Session] = Depends(get_session_factory),
) -> DocumentStatusResponse:
    """Re-run text extraction for an owned or editable document."""
    status_resp = mark_document_for_reprocess(
        db=db, current_user=current_user, document_id=document_id
    )
    enqueue_document_extraction(document_id, background_tasks, session_factory)
    return status_resp


@router.delete("/{document_id}", status_code=status.HTTP_200_OK)
def remove_document(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Delete an owned document and all derived pages/permissions."""
    delete_user_document(db=db, current_user=current_user, document_id=document_id)
    return {"message": "Document deleted successfully."}


@router.get("/{document_id}/permissions", response_model=list[DocumentPermissionResponse])
def read_document_permissions(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[DocumentPermissionResponse]:
    """List users who have shared access to this document (owner only)."""
    return list_document_permissions(
        db=db, current_user=current_user, document_id=document_id
    )


@router.post(
    "/{document_id}/permissions",
    response_model=DocumentPermissionResponse,
    status_code=status.HTTP_201_CREATED,
)
def share_document(
    document_id: uuid.UUID,
    payload: ShareDocumentRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentPermissionResponse:
    """Grant or update viewer/editor permission for another workspace user."""
    return grant_document_permission(
        db=db,
        current_user=current_user,
        document_id=document_id,
        email=payload.email,
        access_level=payload.access_level,
    )


@router.delete(
    "/{document_id}/permissions/{permission_id}",
    status_code=status.HTTP_200_OK,
)
def unshare_document(
    document_id: uuid.UUID,
    permission_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Revoke a user's shared access to this document."""
    revoke_document_permission(
        db=db,
        current_user=current_user,
        document_id=document_id,
        permission_id=permission_id,
    )
    return {"message": "Permission revoked successfully."}
