"""RAG indexing (chunking + embedding storage) and permission-filtered vector search."""

import uuid
from dataclasses import dataclass

import numpy as np
from sqlalchemy import delete, or_, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.document import (
    Document,
    DocumentChunk,
    DocumentPage,
    DocumentPermission,
)
from app.models.user import User
from app.rag.chunker import chunk_document_pages
from app.rag.embeddings import (
    EmbeddingConfigurationError,
    EmbeddingProvider,
    EmbeddingServiceError,
    GeminiEmbeddingClient,
)
from app.services.dashboard_service import log_activity


@dataclass(frozen=True)
class RetrievedChunk:
    """Semantic search match with source citation metadata and cosine similarity score."""

    chunk_id: uuid.UUID
    document_id: uuid.UUID
    document_title: str
    filename: str
    file_type: str
    chunk_index: int
    page_number: int
    sheet_name: str | None
    content: str
    similarity_score: float


def index_document_chunks(
    db: Session,
    document_id: uuid.UUID,
    embedder: EmbeddingProvider | None = None,
) -> int:
    """Chunk extracted DocumentPage rows, embed via Gemini, and store in pgvector."""
    settings = get_settings()
    doc = db.execute(
        select(Document).where(Document.id == document_id)
    ).scalar_one_or_none()
    if doc is None:
        return 0

    pages = db.execute(
        select(DocumentPage)
        .where(DocumentPage.document_id == doc.id)
        .order_by(DocumentPage.page_number)
    ).scalars().all()

    if not pages:
        doc.rag_status = "failed"
        doc.indexed_chunks = 0
        doc.rag_error = "Extracted pages are missing; please re-extract the document first."
        db.commit()
        return 0

    chunks = chunk_document_pages(
        pages=pages,
        chunk_size=settings.RAG_CHUNK_SIZE,
        chunk_overlap=settings.RAG_CHUNK_OVERLAP,
    )
    if not chunks:
        doc.rag_status = "failed"
        doc.indexed_chunks = 0
        doc.rag_error = "No valid chunks could be generated after text cleaning."
        db.commit()
        return 0

    try:
        provider = embedder or GeminiEmbeddingClient()
        vectors = provider.embed_documents([chunk.content for chunk in chunks])
        if len(vectors) != len(chunks):
            raise EmbeddingServiceError(
                "Embedding count mismatch relative to generated chunks."
            )
    except EmbeddingConfigurationError as exc:
        doc.rag_status = "needs_key"
        doc.indexed_chunks = 0
        doc.rag_error = str(exc)
        db.commit()
        return 0
    except EmbeddingServiceError as exc:
        doc.rag_status = "failed"
        doc.indexed_chunks = 0
        doc.rag_error = str(exc)
        db.commit()
        return 0

    db.execute(
        delete(DocumentChunk).where(DocumentChunk.document_id == doc.id)
    )
    for chunk, vector in zip(chunks, vectors, strict=True):
        db.add(
            DocumentChunk(
                document_id=doc.id,
                chunk_index=chunk.chunk_index,
                page_number=chunk.page_number,
                sheet_name=chunk.sheet_name,
                content=chunk.content,
                char_count=chunk.char_count,
                metadata_json=chunk.metadata,
                embedding=vector,
            )
        )

    doc.rag_status = "indexed"
    doc.indexed_chunks = len(chunks)
    doc.rag_error = None
    log_activity(
        db=db,
        user_id=doc.owner_id,
        action="document_indexed",
        description=f"Indexed {len(chunks)} vector chunk(s) for {doc.filename}.",
        resource_type="document",
        resource_id=str(doc.id),
        commit=False,
    )
    db.commit()
    return len(chunks)


def similarity_search(
    db: Session,
    current_user: User,
    query: str,
    top_k: int = 5,
    document_ids: list[uuid.UUID] | None = None,
    min_score: float = 0.0,
    embedder: EmbeddingProvider | None = None,
) -> list[RetrievedChunk]:
    """Run permission-filtered cosine similarity search across indexed document chunks."""
    cleaned_query = query.strip()
    if not cleaned_query:
        return []

    shared_doc_ids = select(DocumentPermission.document_id).where(
        DocumentPermission.user_id == current_user.id
    )
    permission_filter = or_(
        Document.owner_id == current_user.id,
        Document.id.in_(shared_doc_ids),
    )

    doc_filters = [
        permission_filter,
        Document.status == "ready",
        Document.rag_status == "indexed",
    ]
    if document_ids:
        doc_filters.append(Document.id.in_(document_ids))

    # Early exit if user has zero indexed accessible documents (saves Gemini API calls).
    has_indexed_docs = db.execute(
        select(Document.id).where(*doc_filters).limit(1)
    ).scalar_one_or_none()
    if has_indexed_docs is None:
        return []

    provider = embedder or GeminiEmbeddingClient()
    query_vector = provider.embed_query(cleaned_query)

    dialect_name = db.bind.dialect.name if db.bind is not None else "sqlite"

    if dialect_name == "postgresql":
        distance_expr = DocumentChunk.embedding.cosine_distance(query_vector)
        rows = db.execute(
            select(DocumentChunk, Document, distance_expr.label("distance"))
            .join(Document, DocumentChunk.document_id == Document.id)
            .where(*doc_filters)
            .order_by(distance_expr)
            .limit(top_k)
        ).all()

        results: list[RetrievedChunk] = []
        for chunk, doc, distance in rows:
            score = max(0.0, min(1.0, 1.0 - float(distance)))
            if score >= min_score:
                results.append(
                    RetrievedChunk(
                        chunk_id=chunk.id,
                        document_id=doc.id,
                        document_title=doc.title,
                        filename=doc.filename,
                        file_type=doc.file_type,
                        chunk_index=chunk.chunk_index,
                        page_number=chunk.page_number,
                        sheet_name=chunk.sheet_name,
                        content=chunk.content,
                        similarity_score=round(score, 4),
                    )
                )
        return results

    # Fallback in-memory cosine similarity for SQLite unit tests
    rows = db.execute(
        select(DocumentChunk, Document)
        .join(Document, DocumentChunk.document_id == Document.id)
        .where(*doc_filters)
    ).all()

    q_arr = np.asarray(query_vector, dtype=np.float64)
    q_norm = float(np.linalg.norm(q_arr))
    scored: list[RetrievedChunk] = []

    for chunk, doc in rows:
        c_arr = np.asarray(chunk.embedding, dtype=np.float64)
        c_norm = float(np.linalg.norm(c_arr))
        if q_norm == 0.0 or c_norm == 0.0:
            score = 0.0
        else:
            score = float(np.dot(q_arr, c_arr) / (q_norm * c_norm))
        clamped = max(0.0, min(1.0, score))
        if clamped >= min_score:
            scored.append(
                RetrievedChunk(
                    chunk_id=chunk.id,
                    document_id=doc.id,
                    document_title=doc.title,
                    filename=doc.filename,
                    file_type=doc.file_type,
                    chunk_index=chunk.chunk_index,
                    page_number=chunk.page_number,
                    sheet_name=chunk.sheet_name,
                    content=chunk.content,
                    similarity_score=round(clamped, 4),
                )
            )

    scored.sort(key=lambda item: item.similarity_score, reverse=True)
    return scored[:top_k]
