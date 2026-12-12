"""Pydantic schemas for Admin workspace overview, user management, and permission auditing."""

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, EmailStr


class AdminOverviewResponse(BaseModel):
    """High-level platform counts for workspace administrators."""

    total_users: int
    active_users: int
    admin_count: int
    total_documents: int
    total_chunks: int
    total_conversations: int
    total_permissions: int


class AdminUserItem(BaseModel):
    """User summary with activity footprint for Admin Panel."""

    id: uuid.UUID
    full_name: str
    email: EmailStr
    role: str
    is_active: bool
    document_count: int
    conversation_count: int
    created_at: datetime


class UpdateUserRoleRequest(BaseModel):
    """Payload to change a user's workspace role."""

    role: Literal["admin", "member"]


class UpdateUserStatusRequest(BaseModel):
    """Payload to activate or deactivate a user account."""

    is_active: bool


class AdminDocumentItem(BaseModel):
    """Document summary visible to workspace admins for auditing and permission assignment."""

    id: uuid.UUID
    title: str
    filename: str
    file_type: str
    file_size: int
    status: str
    rag_status: str
    indexed_chunks: int
    owner_name: str
    owner_email: EmailStr
    shared_user_count: int
    created_at: datetime


class AdminPermissionEntry(BaseModel):
    """Cross-workspace view of an active document permission grant."""

    permission_id: uuid.UUID
    document_id: uuid.UUID
    document_filename: str
    owner_email: EmailStr
    shared_with_name: str
    shared_with_email: EmailStr
    access_level: str
    created_at: datetime


class AdminGrantPermissionRequest(BaseModel):
    """Payload for an admin to assign document access to a user by email."""

    email: EmailStr
    access_level: Literal["viewer", "editor"] = "viewer"
