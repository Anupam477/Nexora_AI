"""Pydantic schemas for Usage and AI Performance Analytics."""

import uuid

from pydantic import BaseModel


class DailyUsagePoint(BaseModel):
    """Single day bucket for queries, document uploads, and AI latency."""

    date: str
    queries: int = 0
    uploads: int = 0
    avg_latency_ms: float = 0.0


class TopDocumentUsage(BaseModel):
    """Document ranked by number of times cited in AI Chat responses."""

    document_id: uuid.UUID
    title: str
    filename: str
    file_type: str
    citation_count: int
    indexed_chunks: int


class AnalyticsOverviewResponse(BaseModel):
    """Complete Analytics payload strictly scoped to the authenticated user."""

    days: int
    total_queries: int
    grounded_queries: int
    out_of_context_queries: int
    grounding_rate_pct: float
    avg_latency_ms: float
    p95_latency_ms: int
    total_conversations: int
    accessible_documents: int
    indexed_documents: int
    total_chunks: int
    format_distribution: dict[str, int]
    daily_usage: list[DailyUsagePoint]
    top_cited_documents: list[TopDocumentUsage]
