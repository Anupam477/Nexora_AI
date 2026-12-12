"""Pydantic schemas for RAG vector indexing, hybrid search, and evaluation."""

import uuid
from typing import Literal

from pydantic import BaseModel, Field


class SearchRequest(BaseModel):
    """Query payload for hybrid/vector/keyword retrieval with optional reranking."""

    query: str = Field(..., min_length=2, max_length=1000)
    top_k: int = Field(default=5, ge=1, le=20)
    document_ids: list[uuid.UUID] | None = None
    min_score: float = Field(default=0.0, ge=0.0, le=1.0)
    search_mode: Literal["hybrid", "vector", "keyword"] = "hybrid"
    use_reranking: bool = True


class RetrievedChunkResponse(BaseModel):
    """Single retrieved chunk with hybrid breakdown scores and citation metadata."""

    chunk_id: uuid.UUID
    document_id: uuid.UUID
    document_title: str
    filename: str
    file_type: str
    chunk_index: int
    page_number: int
    sheet_name: str | None = None
    content: str
    similarity_score: float
    vector_score: float = 0.0
    keyword_score: float = 0.0
    rerank_score: float = 0.0
    retrieval_mode: str = "hybrid"


class SearchResponse(BaseModel):
    """Retrieval search response."""

    query: str
    search_mode: str
    use_reranking: bool
    total_matches: int
    matches: list[RetrievedChunkResponse]


class IndexDocumentResponse(BaseModel):
    """Result returned after running chunking + Gemini embedding indexing."""

    document_id: uuid.UUID
    rag_status: str
    indexed_chunks: int
    rag_error: str | None = None


class EvaluationCaseInput(BaseModel):
    """Single labeled evaluation test query."""

    query: str = Field(..., min_length=2, max_length=500)
    expected_document_id: uuid.UUID
    expected_page_number: int | None = Field(default=None, ge=1)


class EvaluationRequest(BaseModel):
    """Payload to evaluate retrieval accuracy across custom or auto-generated cases."""

    cases: list[EvaluationCaseInput] | None = None
    top_k: int = Field(default=5, ge=1, le=20)
    search_mode: Literal["hybrid", "vector", "keyword"] = "hybrid"
    use_reranking: bool = True
    max_auto_cases: int = Field(default=5, ge=1, le=10)


class EvaluationCaseResult(BaseModel):
    """Outcome for a single evaluation test query."""

    query: str
    expected_document_id: uuid.UUID
    expected_page_number: int | None = None
    hit: bool
    first_relevant_rank: int | None = None
    reciprocal_rank: float
    precision_at_k: float
    top_retrieved_filename: str | None = None
    top_score: float
    latency_ms: int


class EvaluationResponse(BaseModel):
    """Aggregated retrieval metrics (Hit Rate@K, Precision@K, MRR) and per-case details."""

    search_mode: str
    use_reranking: bool
    top_k: int
    total_cases: int
    hit_rate_at_k: float
    precision_at_k: float
    mrr: float
    avg_latency_ms: float
    cases: list[EvaluationCaseResult]
