"""Pydantic schemas for document management, extracted page preview, and sharing."""

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, EmailStr, Field


class DocumentResponse(BaseModel):
    """Document metadata and caller access summary."""

    id: uuid.UUID
    owner_id: uuid.UUID
    owner_name: str
    title: str
    filename: str
    file_type: str
    file_size: int
    status: str
    error_message: str | None = None
    total_pages: int
    rag_status: str = "not_indexed"
    indexed_chunks: int = 0
    rag_error: str | None = None
    is_owner: bool
    access_level: str
    created_at: datetime
    updated_at: datetime


class DocumentPagePreview(BaseModel):
    """Single extracted page or Excel worksheet text unit."""

    page_number: int
    sheet_name: str | None = None
    content: str
    char_count: int


class DocumentDetailResponse(DocumentResponse):
    """Document metadata accompanied by extracted text pages."""

    pages: list[DocumentPagePreview]


class DocumentStatusResponse(BaseModel):
    """Lightweight status polling response."""

    id: uuid.UUID
    status: str
    total_pages: int
    error_message: str | None = None
    updated_at: datetime


class ShareDocumentRequest(BaseModel):
    """Payload to grant or update access for another user by email."""

    email: EmailStr
    access_level: Literal["viewer", "editor"] = Field(default="viewer")


class DocumentPermissionResponse(BaseModel):
    """Represents a user's shared access entry on a document."""

    id: uuid.UUID
    document_id: uuid.UUID
    user_id: uuid.UUID
    user_name: str
    user_email: EmailStr
    access_level: str
    created_at: datetime
