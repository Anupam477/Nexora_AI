"""Aggregates real usage statistics and AI performance metrics from PostgreSQL."""

import math
import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.models.chat import Conversation, Message
from app.models.document import Document, DocumentPermission
from app.models.user import User
from app.schemas.analytics import (
    AnalyticsOverviewResponse,
    DailyUsagePoint,
    TopDocumentUsage,
)


def _utc_date_key(dt: datetime) -> str:
    if dt.tzinfo is None:
        return dt.strftime("%Y-%m-%d")
    return dt.astimezone(timezone.utc).strftime("%Y-%m-%d")


def get_user_analytics(
    db: Session,
    current_user: User,
    days: int = 14,
) -> AnalyticsOverviewResponse:
    """Compute user-isolated query throughput, grounding accuracy, latency, and top docs."""
    today = datetime.now(timezone.utc).date()
    start_date = today - timedelta(days=days - 1)
    start_dt = datetime.combine(start_date, datetime.min.time(), tzinfo=timezone.utc)

    # 1. Accessible documents (owned + shared)
    shared_ids = select(DocumentPermission.document_id).where(
        DocumentPermission.user_id == current_user.id
    )
    docs = db.execute(
        select(Document).where(
            or_(
                Document.owner_id == current_user.id,
                Document.id.in_(shared_ids),
            )
        )
    ).scalars().all()
    doc_map = {str(d.id): d for d in docs}

    format_counts = {"pdf": 0, "docx": 0, "xlsx": 0}
    indexed_docs = 0
    total_chunks = 0
    uploads_by_day: dict[str, int] = {}

    for doc in docs:
        fmt = (doc.file_type or "").lower()
        if fmt in format_counts:
            format_counts[fmt] += 1
        if doc.rag_status == "indexed":
            indexed_docs += 1
        total_chunks += int(doc.indexed_chunks or 0)

        created_utc = (
            doc.created_at.replace(tzinfo=timezone.utc)
            if doc.created_at.tzinfo is None
            else doc.created_at.astimezone(timezone.utc)
        )
        if created_utc >= start_dt:
            key = _utc_date_key(created_utc)
            uploads_by_day[key] = uploads_by_day.get(key, 0) + 1

    # 2. User conversations & assistant messages
    convo_ids = db.execute(
        select(Conversation.id).where(Conversation.user_id == current_user.id)
    ).scalars().all()

    assistant_msgs: list[Message] = []
    if convo_ids:
        assistant_msgs = db.execute(
            select(Message).where(
                Message.conversation_id.in_(convo_ids),
                Message.role == "assistant",
            )
        ).scalars().all()

    total_queries = len(assistant_msgs)
    grounded_queries = sum(1 for m in assistant_msgs if m.is_grounded)
    out_of_context_queries = total_queries - grounded_queries
    grounding_rate = (
        round((grounded_queries / total_queries) * 100.0, 1)
        if total_queries > 0
        else 0.0
    )

    latencies = sorted(
        int(m.latency_ms) for m in assistant_msgs if m.latency_ms is not None
    )
    avg_latency = (
        round(sum(latencies) / len(latencies), 1) if latencies else 0.0
    )
    if latencies:
        p95_idx = min(len(latencies) - 1, max(0, math.ceil(0.95 * len(latencies)) - 1))
        p95_latency = latencies[p95_idx]
    else:
        p95_latency = 0

    queries_by_day: dict[str, list[int]] = {}
    citation_counts: dict[str, int] = {}

    for msg in assistant_msgs:
        created_utc = (
            msg.created_at.replace(tzinfo=timezone.utc)
            if msg.created_at.tzinfo is None
            else msg.created_at.astimezone(timezone.utc)
        )
        if created_utc >= start_dt:
            key = _utc_date_key(created_utc)
            queries_by_day.setdefault(key, []).append(int(msg.latency_ms or 0))

        seen_in_msg: set[str] = set()
        for cit in msg.citations_json or []:
            doc_id_str = str(cit.get("document_id", ""))
            if doc_id_str and doc_id_str in doc_map and doc_id_str not in seen_in_msg:
                seen_in_msg.add(doc_id_str)
                citation_counts[doc_id_str] = citation_counts.get(doc_id_str, 0) + 1

    # 3. Build continuous daily series
    daily_usage: list[DailyUsagePoint] = []
    for offset in range(days):
        day = start_date + timedelta(days=offset)
        day_str = day.strftime("%Y-%m-%d")
        day_latencies = queries_by_day.get(day_str, [])
        day_avg_lat = (
            round(sum(day_latencies) / len(day_latencies), 1)
            if day_latencies
            else 0.0
        )
        daily_usage.append(
            DailyUsagePoint(
                date=day_str,
                queries=len(day_latencies),
                uploads=uploads_by_day.get(day_str, 0),
                avg_latency_ms=day_avg_lat,
            )
        )

    # 4. Top cited documents
    top_docs: list[TopDocumentUsage] = []
    for doc_id_str, count in sorted(
        citation_counts.items(), key=lambda item: item[1], reverse=True
    )[:5]:
        doc = doc_map[doc_id_str]
        top_docs.append(
            TopDocumentUsage(
                document_id=uuid.UUID(doc_id_str),
                title=doc.title,
                filename=doc.filename,
                file_type=doc.file_type,
                citation_count=count,
                indexed_chunks=int(doc.indexed_chunks or 0),
            )
        )

    return AnalyticsOverviewResponse(
        days=days,
        total_queries=total_queries,
        grounded_queries=grounded_queries,
        out_of_context_queries=out_of_context_queries,
        grounding_rate_pct=grounding_rate,
        avg_latency_ms=avg_latency,
        p95_latency_ms=p95_latency,
        total_conversations=len(convo_ids),
        accessible_documents=len(docs),
        indexed_documents=indexed_docs,
        total_chunks=total_chunks,
        format_distribution=format_counts,
        daily_usage=daily_usage,
        top_cited_documents=top_docs,
    )
