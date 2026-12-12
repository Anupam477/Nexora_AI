"""RAG vector indexing, hybrid similarity search, and evaluation endpoints."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.rag.advanced import advanced_search
from app.rag.embeddings import (
    EmbeddingConfigurationError,
    EmbeddingProvider,
    EmbeddingServiceError,
    get_embedder,
)
from app.rag.evaluator import (
    EvalCaseInput,
    build_auto_evaluation_cases,
    evaluate_retrieval,
)
from app.rag.retriever import index_document_chunks
from app.schemas.rag import (
    EvaluationCaseResult,
    EvaluationRequest,
    EvaluationResponse,
    IndexDocumentResponse,
    RetrievedChunkResponse,
    SearchRequest,
    SearchResponse,
)
from app.services.document_service import _get_accessible_document

router = APIRouter(prefix="/rag", tags=["RAG Pipeline"])


def _optional_embedder() -> EmbeddingProvider | None:
    """Return Gemini embedder when configured, or None without throwing on dependency setup."""
    try:
        return get_embedder()
    except EmbeddingConfigurationError:
        return None


@router.post("/documents/{document_id}/index", response_model=IndexDocumentResponse)
def index_document(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    embedder: EmbeddingProvider | None = Depends(_optional_embedder),
) -> IndexDocumentResponse:
    """Chunk and embed an accessible extracted document into PostgreSQL + pgvector."""
    doc, _, _ = _get_accessible_document(
        db, document_id, current_user, require_edit=True
    )
    if doc.status != "ready":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Document text extraction is not complete yet (status: {doc.status}).",
        )

    index_document_chunks(db=db, document_id=doc.id, embedder=embedder)
    db.refresh(doc)
    return IndexDocumentResponse(
        document_id=doc.id,
        rag_status=doc.rag_status,
        indexed_chunks=doc.indexed_chunks,
        rag_error=doc.rag_error,
    )


@router.post("/search", response_model=SearchResponse)
def search_knowledge_base(
    payload: SearchRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    embedder: EmbeddingProvider | None = Depends(_optional_embedder),
) -> SearchResponse:
    """Search across user-permitted indexed chunks using hybrid, vector, or keyword mode."""
    try:
        matches = advanced_search(
            db=db,
            current_user=current_user,
            query=payload.query,
            top_k=payload.top_k,
            document_ids=payload.document_ids,
            min_score=payload.min_score,
            search_mode=payload.search_mode,
            use_reranking=payload.use_reranking,
            embedder=embedder,
        )
    except EmbeddingConfigurationError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except EmbeddingServiceError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc

    return SearchResponse(
        query=payload.query,
        search_mode=payload.search_mode,
        use_reranking=payload.use_reranking,
        total_matches=len(matches),
        matches=[
            RetrievedChunkResponse(
                chunk_id=m.chunk_id,
                document_id=m.document_id,
                document_title=m.document_title,
                filename=m.filename,
                file_type=m.file_type,
                chunk_index=m.chunk_index,
                page_number=m.page_number,
                sheet_name=m.sheet_name,
                content=m.content,
                similarity_score=m.similarity_score,
                vector_score=m.vector_score,
                keyword_score=m.keyword_score,
                rerank_score=m.rerank_score,
                retrieval_mode=m.retrieval_mode,
            )
            for m in matches
        ],
    )


@router.post("/evaluate", response_model=EvaluationResponse)
def evaluate_rag_retrieval(
    payload: EvaluationRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    embedder: EmbeddingProvider | None = Depends(_optional_embedder),
) -> EvaluationResponse:
    """Measure Precision@K, Hit Rate@K, and MRR over custom or auto-generated cases."""
    if payload.cases:
        eval_cases = [
            EvalCaseInput(
                query=c.query,
                expected_document_id=c.expected_document_id,
                expected_page_number=c.expected_page_number,
            )
            for c in payload.cases
        ]
    else:
        eval_cases = build_auto_evaluation_cases(
            db=db, current_user=current_user, max_cases=payload.max_auto_cases
        )

    if not eval_cases:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least 1 indexed document is required to run retrieval evaluation.",
        )

    try:
        summary = evaluate_retrieval(
            db=db,
            current_user=current_user,
            cases=eval_cases,
            top_k=payload.top_k,
            search_mode=payload.search_mode,
            use_reranking=payload.use_reranking,
            embedder=embedder,
        )
    except EmbeddingConfigurationError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except EmbeddingServiceError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc

    return EvaluationResponse(
        search_mode=summary.search_mode,
        use_reranking=summary.use_reranking,
        top_k=summary.top_k,
        total_cases=summary.total_cases,
        hit_rate_at_k=summary.hit_rate_at_k,
        precision_at_k=summary.precision_at_k,
        mrr=summary.mrr,
        avg_latency_ms=summary.avg_latency_ms,
        cases=[
            EvaluationCaseResult(
                query=c.query,
                expected_document_id=c.expected_document_id,
                expected_page_number=c.expected_page_number,
                hit=c.hit,
                first_relevant_rank=c.first_relevant_rank,
                reciprocal_rank=c.reciprocal_rank,
                precision_at_k=c.precision_at_k,
                top_retrieved_filename=c.top_retrieved_filename,
                top_score=c.top_score,
                latency_ms=c.latency_ms,
            )
            for c in summary.cases
        ],
    )
