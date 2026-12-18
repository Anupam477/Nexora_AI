"""Dedicated Redis background worker for document parsing and Gemini RAG indexing."""

import json
import logging
import signal
import time
import uuid

from sqlalchemy import select

from app.core.cache import get_redis_client
from app.core.config import get_settings
from app.core.database import SessionLocal, init_db
from app.models.document import Document
from app.rag.retriever import index_document_chunks
from app.services.document_service import run_document_extraction
from app.services.queue_service import QUEUE_KEY

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [worker] %(levelname)s %(message)s",
)
logger = logging.getLogger("nexora.worker")

_running = True


def _handle_signal(_signum: int, _frame: object) -> None:
    global _running
    logger.info("Shutdown signal received; stopping worker gracefully...")
    _running = False


def process_job_payload(raw_payload: str) -> None:
    """Execute one serialized Redis worker job cleanly."""
    data = json.loads(raw_payload)
    job_type = str(data.get("type") or "")
    doc_id = uuid.UUID(str(data["document_id"]))

    if job_type == "extract_document":
        logger.info("Extracting document %s", doc_id)
        run_document_extraction(doc_id, SessionLocal)
        return

    if job_type == "index_document":
        logger.info("Indexing RAG vectors for document %s", doc_id)
        with SessionLocal() as db:
            doc = db.execute(
                select(Document).where(Document.id == doc_id)
            ).scalar_one_or_none()
            if doc is None:
                return
            doc.rag_status = "indexing"
            doc.rag_error = None
            db.commit()
            chunks_count = index_document_chunks(db=db, document_id=doc_id)
            logger.info("Indexed %d chunks for document %s", chunks_count, doc_id)
        return

    logger.warning("Ignoring unknown worker job type: %s", job_type)


def run_worker_loop() -> None:
    """Block on Redis job queue and process heavy ingestion/indexing workloads off API nodes."""
    signal.signal(signal.SIGINT, _handle_signal)
    signal.signal(signal.SIGTERM, _handle_signal)

    settings = get_settings()
    if not settings.REDIS_URL.strip():
        raise RuntimeError("REDIS_URL must be configured to run Nexora background worker.")

    init_db()
    logger.info("Nexora worker started; listening on Redis queue '%s'.", QUEUE_KEY)

    while _running:
        client = get_redis_client()
        if client is None:
            time.sleep(2.0)
            continue

        try:
            item = client.brpop(QUEUE_KEY, timeout=3)
            if not item:
                continue
            _, raw_payload = item
            process_job_payload(raw_payload)
        except Exception as exc:
            logger.exception("Worker failed processing job: %s", exc)
            time.sleep(1.0)


if __name__ == "__main__":
    run_worker_loop()
