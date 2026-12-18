"""Pydantic schemas for AI Chat conversations, messages, and source citations."""

import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class CitationItem(BaseModel):
    """Structured source citation mapping an inline tag [S1] to a document location."""

    citation_label: str
    document_id: uuid.UUID
    document_title: str
    filename: str
    file_type: str
    page_number: int
    sheet_name: str | None = None
    chunk_index: int
    excerpt: str
    similarity_score: float


class MessageResponse(BaseModel):
    """Single message inside a conversation."""

    id: uuid.UUID
    conversation_id: uuid.UUID
    role: str
    content: str
    citations: list[CitationItem] = Field(default_factory=list)
    is_grounded: bool = True
    latency_ms: int | None = None
    model_name: str | None = None
    created_at: datetime


class ConversationSummaryResponse(BaseModel):
    """Compact conversation thread metadata for sidebar and history view."""

    id: uuid.UUID
    title: str
    selected_doc_ids: list[uuid.UUID] = Field(default_factory=list)
    message_count: int = 0
    last_message_preview: str | None = None
    created_at: datetime
    updated_at: datetime


class ConversationDetailResponse(BaseModel):
    """Full conversation with ordered message thread."""

    id: uuid.UUID
    title: str
    selected_doc_ids: list[uuid.UUID] = Field(default_factory=list)
    messages: list[MessageResponse]
    created_at: datetime
    updated_at: datetime


class CreateConversationRequest(BaseModel):
    """Optional parameters when explicitly creating a new conversation."""

    title: str | None = Field(default=None, max_length=200)
    selected_doc_ids: list[uuid.UUID] = Field(default_factory=list)


class UpdateConversationRequest(BaseModel):
    """Rename or update document scope for an existing conversation."""

    title: str | None = Field(default=None, min_length=1, max_length=200)
    selected_doc_ids: list[uuid.UUID] | None = None


class AskQuestionRequest(BaseModel):
    """Payload to ask a question against permitted documents."""

    question: str = Field(..., min_length=2, max_length=2000)
    conversation_id: uuid.UUID | None = None
    document_ids: list[uuid.UUID] | None = None
    client_timezone: str | None = Field(default=None, max_length=64)


class AskQuestionResponse(BaseModel):
    """Response returned after retrieving chunks and generating a cited AI answer."""

    conversation_id: uuid.UUID
    conversation_title: str
    rewritten_query: str | None = None
    retrieval_mode: str = "hybrid"
    user_message: MessageResponse
    assistant_message: MessageResponse
