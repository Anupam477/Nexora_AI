"""Retrieval quality evaluation (Hit Rate@K, Precision@K, MRR, and latency)."""

import time
import uuid
from dataclasses import dataclass

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.models.document import Document, DocumentChunk, DocumentPermission
from app.models.user import User
from app.rag.advanced import advanced_search, tokenize_meaningful
from app.rag.embeddings import EmbeddingProvider


@dataclass(frozen=True)
class EvalCaseInput:
    """Single labeled retrieval evaluation test case."""

    query: str
    expected_document_id: uuid.UUID
    expected_page_number: int | None = None


@dataclass(frozen=True)
class EvalCaseReport:
    """Detailed outcome for one retrieval evaluation query."""

    query: str
    expected_document_id: uuid.UUID
    expected_page_number: int | None
    hit: bool
    first_relevant_rank: int | None
    reciprocal_rank: float
    precision_at_k: float
    top_retrieved_filename: str | None
    top_score: float
    latency_ms: int


@dataclass(frozen=True)
class EvaluationSummary:
    """Aggregate Information Retrieval metrics across all evaluated cases."""

    search_mode: str
    use_reranking: bool
    top_k: int
    total_cases: int
    hit_rate_at_k: float
    precision_at_k: float
    mrr: float
    avg_latency_ms: float
    cases: list[EvalCaseReport]


def build_auto_evaluation_cases(
    db: Session,
    current_user: User,
    max_cases: int = 5,
) -> list[EvalCaseInput]:
    """Build representative benchmark queries directly from the user's indexed chunks."""
    shared_doc_ids = select(DocumentPermission.document_id).where(
        DocumentPermission.user_id == current_user.id
    )
    rows = db.execute(
        select(DocumentChunk, Document)
        .join(Document, DocumentChunk.document_id == Document.id)
        .where(
            or_(
                Document.owner_id == current_user.id,
                Document.id.in_(shared_doc_ids),
            ),
            Document.status == "ready",
            Document.rag_status == "indexed",
        )
        .order_by(Document.created_at.desc(), DocumentChunk.chunk_index.asc())
        .limit(max_cases * 2)
    ).all()

    cases: list[EvalCaseInput] = []
    seen_docs: set[tuple[uuid.UUID, int]] = set()

    for chunk, doc in rows:
        key = (doc.id, chunk.page_number)
        if key in seen_docs:
            continue
        seen_docs.add(key)

        tokens = tokenize_meaningful(chunk.content)
        if len(tokens) < 2:
            continue
        query_phrase = " ".join(tokens[:8])
        cases.append(
            EvalCaseInput(
                query=query_phrase,
                expected_document_id=doc.id,
                expected_page_number=chunk.page_number,
            )
        )
        if len(cases) >= max_cases:
            break

    return cases


def evaluate_retrieval(
    db: Session,
    current_user: User,
    cases: list[EvalCaseInput],
    top_k: int = 5,
    search_mode: str = "hybrid",
    use_reranking: bool = True,
    embedder: EmbeddingProvider | None = None,
) -> EvaluationSummary:
    """Measure Hit Rate@K (Recall@K), Precision@K, MRR, and latency across cases."""
    if not cases:
        return EvaluationSummary(
            search_mode=search_mode,
            use_reranking=use_reranking,
            top_k=top_k,
            total_cases=0,
            hit_rate_at_k=0.0,
            precision_at_k=0.0,
            mrr=0.0,
            avg_latency_ms=0.0,
            cases=[],
        )

    reports: list[EvalCaseReport] = []
    hit_sum = 0
    precision_sum = 0.0
    mrr_sum = 0.0
    latency_sum = 0

    for case in cases:
        started = time.perf_counter()
        matches = advanced_search(
            db=db,
            current_user=current_user,
            query=case.query,
            top_k=top_k,
            search_mode=search_mode,
            use_reranking=use_reranking,
            embedder=embedder,
        )
        elapsed_ms = int((time.perf_counter() - started) * 1000)

        relevant_ranks: list[int] = []
        for idx, match in enumerate(matches, start=1):
            doc_matches = match.document_id == case.expected_document_id
            page_matches = (
                case.expected_page_number is None
                or match.page_number == case.expected_page_number
            )
            if doc_matches and page_matches:
                relevant_ranks.append(idx)

        hit = len(relevant_ranks) > 0
        first_rank = relevant_ranks[0] if hit else None
        rr = (1.0 / first_rank) if first_rank is not None else 0.0
        precision = (len(relevant_ranks) / top_k) if top_k > 0 else 0.0

        if hit:
            hit_sum += 1
        precision_sum += precision
        mrr_sum += rr
        latency_sum += elapsed_ms

        reports.append(
            EvalCaseReport(
                query=case.query,
                expected_document_id=case.expected_document_id,
                expected_page_number=case.expected_page_number,
                hit=hit,
                first_relevant_rank=first_rank,
                reciprocal_rank=round(rr, 4),
                precision_at_k=round(precision, 4),
                top_retrieved_filename=matches[0].filename if matches else None,
                top_score=matches[0].similarity_score if matches else 0.0,
                latency_ms=elapsed_ms,
            )
        )

    n = len(cases)
    return EvaluationSummary(
        search_mode=search_mode,
        use_reranking=use_reranking,
        top_k=top_k,
        total_cases=n,
        hit_rate_at_k=round(hit_sum / n, 4),
        precision_at_k=round(precision_sum / n, 4),
        mrr=round(mrr_sum / n, 4),
        avg_latency_ms=round(latency_sum / n, 2),
        cases=reports,
    )
