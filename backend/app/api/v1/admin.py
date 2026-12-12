"""Admin-only endpoints for user management, document auditing, and permission control."""

import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.deps import require_admin
from app.core.database import get_db
from app.models.user import User
from app.schemas.admin import (
    AdminDocumentItem,
    AdminGrantPermissionRequest,
    AdminOverviewResponse,
    AdminPermissionEntry,
    AdminUserItem,
    UpdateUserRoleRequest,
    UpdateUserStatusRequest,
)
from app.services.admin_service import (
    admin_grant_permission,
    admin_revoke_permission,
    get_admin_overview,
    list_all_documents,
    list_all_permissions,
    list_all_users,
    update_user_role,
    update_user_status,
)

router = APIRouter(prefix="/admin", tags=["Admin Panel"])


@router.get("/overview", response_model=AdminOverviewResponse)
def read_admin_overview(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminOverviewResponse:
    """Return workspace-wide counts for administrators."""
    return get_admin_overview(db)


@router.get("/users", response_model=list[AdminUserItem])
def read_all_users(
    search: str | None = Query(default=None),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[AdminUserItem]:
    """List all users in the workspace."""
    return list_all_users(db, search=search)


@router.patch("/users/{user_id}/role", response_model=AdminUserItem)
def change_user_role(
    user_id: uuid.UUID,
    payload: UpdateUserRoleRequest,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminUserItem:
    """Change another user's role between admin and member."""
    return update_user_role(db, admin_user, user_id, payload.role)


@router.patch("/users/{user_id}/status", response_model=AdminUserItem)
def change_user_status(
    user_id: uuid.UUID,
    payload: UpdateUserStatusRequest,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminUserItem:
    """Activate or deactivate another user's account."""
    return update_user_status(db, admin_user, user_id, payload.is_active)


@router.get("/documents", response_model=list[AdminDocumentItem])
def read_all_documents(
    search: str | None = Query(default=None),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[AdminDocumentItem]:
    """Audit all documents across the workspace."""
    return list_all_documents(db, search=search)


@router.get("/permissions", response_model=list[AdminPermissionEntry])
def read_all_permissions(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[AdminPermissionEntry]:
    """List all shared document permissions across the workspace."""
    return list_all_permissions(db)


@router.post(
    "/documents/{document_id}/permissions",
    response_model=AdminPermissionEntry,
    status_code=status.HTTP_201_CREATED,
)
def grant_permission_as_admin(
    document_id: uuid.UUID,
    payload: AdminGrantPermissionRequest,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminPermissionEntry:
    """Assign viewer/editor access on any document as workspace admin."""
    return admin_grant_permission(
        db=db,
        admin_user=admin_user,
        document_id=document_id,
        email=payload.email,
        access_level=payload.access_level,
    )


@router.delete("/permissions/{permission_id}", status_code=status.HTTP_200_OK)
def revoke_permission_as_admin(
    permission_id: uuid.UUID,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Revoke any shared document permission as workspace admin."""
    admin_revoke_permission(db, admin_user, permission_id)
    return {"message": "Permission revoked by admin."}
