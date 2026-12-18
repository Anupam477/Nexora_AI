"""Distributed Redis background job queue with local FastAPI fallback."""

import json
import logging
import uuid

from fastapi import BackgroundTasks
from sqlalchemy.orm import Session, sessionmaker

from app.core.cache import get_redis_client
from app.core.config import get_settings
from app.models.document import Document
from app.rag.embeddings import EmbeddingProvider
from app.rag.retriever import index_document_chunks
from app.services.document_service import run_document_extraction

logger = logging.getLogger(__name__)
QUEUE_KEY = "nexora:jobs"


def _enqueue_redis_job(job_type: str, document_id: uuid.UUID) -> bool:
    """Push a background job into Redis when distributed queue mode is enabled."""
    settings = get_settings()
    if not settings.BACKGROUND_QUEUE_ENABLED:
        return False

    client = get_redis_client()
    if client is None:
        return False

    payload = json.dumps({"type": job_type, "document_id": str(document_id)})
    try:
        client.lpush(QUEUE_KEY, payload)
        return True
    except Exception as exc:
        logger.warning("Redis enqueue failed (%s); running job locally.", exc)
        return False


def enqueue_document_extraction(
    document_id: uuid.UUID,
    background_tasks: BackgroundTasks,
    session_factory: sessionmaker[Session],
) -> str:
    """Dispatch extraction to Redis worker when enabled, else FastAPI BackgroundTasks."""
    if _enqueue_redis_job("extract_document", document_id):
        return "redis"
    background_tasks.add_task(run_document_extraction, document_id, session_factory)
    return "local"


def enqueue_or_run_document_indexing(
    db: Session,
    doc: Document,
    embedder: EmbeddingProvider | None = None,
) -> str:
    """Dispatch vector indexing to Redis worker in scaled mode, or run inline cleanly."""
    if embedder is None and _enqueue_redis_job("index_document", doc.id):
        doc.rag_status = "queued"
        doc.rag_error = None
        db.commit()
        return "redis"

    index_document_chunks(db=db, document_id=doc.id, embedder=embedder)
    return "inline"
