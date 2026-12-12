"""Advanced RAG components: Query Rewriting, Hybrid Search (RRF), and Reranking."""

import math
import re
import uuid
from dataclasses import dataclass, replace
from typing import Protocol, Sequence

from google import genai
from google.genai import types
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.document import Document, DocumentChunk, DocumentPermission
from app.models.user import User
from app.rag.embeddings import EmbeddingProvider
from app.rag.retriever import RetrievedChunk, similarity_search

_TOKEN_RE = re.compile(r"[a-z0-9]+(?:[-_][a-z0-9]+)*", re.IGNORECASE)
_STOPWORDS = frozenset(
    {
        "a",
        "an",
        "and",
        "are",
        "as",
        "at",
        "be",
        "by",
        "can",
        "did",
        "do",
        "for",
        "from",
        "how",
        "in",
        "is",
        "it",
        "of",
        "on",
        "or",
        "that",
        "the",
        "this",
        "to",
        "was",
        "were",
        "what",
        "when",
        "where",
        "which",
        "who",
        "why",
        "with",
        "you",
        "your",
    }
)
_AMBIGUOUS_REFS = frozenset(
    {"it", "its", "that", "this", "those", "these", "they", "them", "their", "same", "above"}
)


@dataclass(frozen=True)
class AdvancedRetrievedChunk(RetrievedChunk):
    """Retrieved chunk enriched with vector, keyword, and rerank scores."""

    vector_score: float = 0.0
    keyword_score: float = 0.0
    rerank_score: float = 0.0
    retrieval_mode: str = "hybrid"


class QueryRewriterProvider(Protocol):
    """Interface for conversational query rewriting."""

    def rewrite(
        self,
        question: str,
        chat_history: Sequence[tuple[str, str]] = (),
    ) -> str: ...


def tokenize_meaningful(text: str) -> list[str]:
    """Extract lowercase alphanumeric/hyphenated tokens excluding common stopwords."""
    tokens = [tok.lower() for tok in _TOKEN_RE.findall(text)]
    meaningful = [tok for tok in tokens if tok not in _STOPWORDS and len(tok) > 1]
    return meaningful or tokens


def needs_query_rewrite(
    question: str,
    chat_history: Sequence[tuple[str, str]] = (),
) -> bool:
    """Detect short or pronoun-heavy follow-up questions that benefit from rewriting."""
    if not chat_history:
        return False
    lowered_tokens = [tok.lower() for tok in _TOKEN_RE.findall(question)]
    if len(lowered_tokens) <= 5:
        return True
    return any(tok in _AMBIGUOUS_REFS for tok in lowered_tokens)


class GeminiQueryRewriter:
    """Rewrites ambiguous follow-up questions into standalone search queries."""

    def __init__(self, api_key: str | None = None, model_name: str | None = None) -> None:
        settings = get_settings()
        self.api_key = (
            api_key if api_key is not None else settings.GEMINI_API_KEY
        ).strip()
        self.model_name = model_name or settings.GEMINI_CHAT_MODEL

    def rewrite(
        self,
        question: str,
        chat_history: Sequence[tuple[str, str]] = (),
    ) -> str:
        """Rewrite a follow-up question using prior chat turns, falling back cleanly."""
        cleaned = " ".join(question.strip().split())
        if not needs_query_rewrite(cleaned, chat_history):
            return cleaned

        recent_user_turns = [
            content for role, content in chat_history if role == "user"
        ][-2:]
        if not self.api_key:
            # Offline deterministic fallback: combine previous topic with follow-up
            if recent_user_turns:
                return f"{recent_user_turns[-1]} ({cleaned})"
            return cleaned

        history_text = "\n".join(
            f"{'User' if r == 'user' else 'Assistant'}: {c}"
            for r, c in list(chat_history)[-4:]
        )
        prompt = (
            "Rewrite the Current Question into a concise, self-contained search query "
            "using the Conversation History so it can be searched without prior context. "
            "Return ONLY the rewritten search query, nothing else.\n\n"
            f"Conversation History:\n{history_text}\n\n"
            f"Current Question: {cleaned}"
        )
        try:
            client = genai.Client(api_key=self.api_key)
            response = client.models.generate_content(
                model=self.model_name,
                contents=prompt,
                config=types.GenerateContentConfig(temperature=0.0),
            )
            rewritten = " ".join((response.text or "").strip().split())
            return rewritten or cleaned
        except Exception:
            if recent_user_turns:
                return f"{recent_user_turns[-1]} ({cleaned})"
            return cleaned


def compute_lexical_score(query: str, content: str) -> float:
    """Compute normalized BM25-inspired keyword coverage + exact phrase bonus in [0, 1]."""
    query_tokens = tokenize_meaningful(query)
    if not query_tokens or not content:
        return 0.0

    content_lower = content.lower()
    content_tokens = tokenize_meaningful(content)
    if not content_tokens:
        return 0.0

    freq_map: dict[str, int] = {}
    for tok in content_tokens:
        freq_map[tok] = freq_map.get(tok, 0) + 1

    unique_q = list(dict.fromkeys(query_tokens))
    matched_weight = 0.0
    for q_tok in unique_q:
        tf = freq_map.get(q_tok, 0)
        if tf > 0:
            # BM25-style sublinear TF saturation
            matched_weight += (tf * 2.2) / (tf + 1.2)
        elif q_tok in content_lower:
            matched_weight += 0.65

    coverage = matched_weight / max(1.0, len(unique_q) * 1.4)

    # Bonus for exact multi-word phrase match
    cleaned_q = " ".join(query.strip().lower().split())
    phrase_bonus = 0.2 if len(unique_q) >= 2 and cleaned_q in content_lower else 0.0

    return round(min(1.0, coverage + phrase_bonus), 4)


def keyword_search(
    db: Session,
    current_user: User,
    query: str,
    top_k: int = 10,
    document_ids: list[uuid.UUID] | None = None,
) -> list[AdvancedRetrievedChunk]:
    """Run permission-filtered full-text keyword search over indexed document chunks."""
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

    dialect_name = db.bind.dialect.name if db.bind is not None else "sqlite"

    if dialect_name == "postgresql":
        ts_vec = func.to_tsvector("english", DocumentChunk.content)
        ts_query = func.websearch_to_tsquery("english", cleaned_query)
        rank_expr = func.ts_rank_cd(ts_vec, ts_query)

        rows = db.execute(
            select(DocumentChunk, Document, rank_expr.label("fts_rank"))
            .join(Document, DocumentChunk.document_id == Document.id)
            .where(*doc_filters, ts_vec.op("@@")(ts_query))
            .order_by(rank_expr.desc())
            .limit(top_k)
        ).all()

        results: list[AdvancedRetrievedChunk] = []
        for chunk, doc, fts_rank in rows:
            lex_score = max(
                compute_lexical_score(cleaned_query, chunk.content),
                round(min(1.0, float(fts_rank or 0.0)), 4),
            )
            results.append(
                AdvancedRetrievedChunk(
                    chunk_id=chunk.id,
                    document_id=doc.id,
                    document_title=doc.title,
                    filename=doc.filename,
                    file_type=doc.file_type,
                    chunk_index=chunk.chunk_index,
                    page_number=chunk.page_number,
                    sheet_name=chunk.sheet_name,
                    content=chunk.content,
                    similarity_score=lex_score,
                    vector_score=0.0,
                    keyword_score=lex_score,
                    rerank_score=lex_score,
                    retrieval_mode="keyword",
                )
            )
        if results:
            return results

    # Fallback lexical scoring (SQLite unit tests or exact substring/ID fallback on Postgres)
    rows = db.execute(
        select(DocumentChunk, Document)
        .join(Document, DocumentChunk.document_id == Document.id)
        .where(*doc_filters)
    ).all()

    scored: list[AdvancedRetrievedChunk] = []
    for chunk, doc in rows:
        lex_score = compute_lexical_score(cleaned_query, chunk.content)
        if lex_score > 0.0:
            scored.append(
                AdvancedRetrievedChunk(
                    chunk_id=chunk.id,
                    document_id=doc.id,
                    document_title=doc.title,
                    filename=doc.filename,
                    file_type=doc.file_type,
                    chunk_index=chunk.chunk_index,
                    page_number=chunk.page_number,
                    sheet_name=chunk.sheet_name,
                    content=chunk.content,
                    similarity_score=lex_score,
                    vector_score=0.0,
                    keyword_score=lex_score,
                    rerank_score=lex_score,
                    retrieval_mode="keyword",
                )
            )

    scored.sort(key=lambda item: item.keyword_score, reverse=True)
    return scored[:top_k]


def fuse_with_rrf(
    vector_hits: Sequence[RetrievedChunk],
    keyword_hits: Sequence[AdvancedRetrievedChunk],
    query: str,
    rrf_k: int = 60,
) -> list[AdvancedRetrievedChunk]:
    """Merge vector and keyword rankings via Reciprocal Rank Fusion (RRF)."""
    merged: dict[uuid.UUID, dict[str, object]] = {}

    for rank, hit in enumerate(vector_hits, start=1):
        entry = merged.setdefault(
            hit.chunk_id,
            {
                "base": hit,
                "vector_score": hit.similarity_score,
                "keyword_score": compute_lexical_score(query, hit.content),
                "rrf": 0.0,
            },
        )
        entry["vector_score"] = hit.similarity_score
        entry["rrf"] = float(entry["rrf"]) + 1.0 / (rrf_k + rank)

    for rank, hit in enumerate(keyword_hits, start=1):
        entry = merged.setdefault(
            hit.chunk_id,
            {
                "base": hit,
                "vector_score": 0.0,
                "keyword_score": hit.keyword_score,
                "rrf": 0.0,
            },
        )
        entry["keyword_score"] = max(float(entry["keyword_score"]), hit.keyword_score)
        entry["rrf"] = float(entry["rrf"]) + 1.0 / (rrf_k + rank)

    # Max theoretical RRF when ranked #1 in both lists
    max_rrf = 2.0 / (rrf_k + 1)
    fused: list[AdvancedRetrievedChunk] = []

    for item in merged.values():
        base = item["base"]
        assert isinstance(base, RetrievedChunk)
        v_score = float(item["vector_score"])
        k_score = float(item["keyword_score"])
        rrf_norm = min(1.0, float(item["rrf"]) / max_rrf)
        combined = round(max(v_score, k_score, rrf_norm), 4)

        fused.append(
            AdvancedRetrievedChunk(
                chunk_id=base.chunk_id,
                document_id=base.document_id,
                document_title=base.document_title,
                filename=base.filename,
                file_type=base.file_type,
                chunk_index=base.chunk_index,
                page_number=base.page_number,
                sheet_name=base.sheet_name,
                content=base.content,
                similarity_score=combined,
                vector_score=round(v_score, 4),
                keyword_score=round(k_score, 4),
                rerank_score=round(rrf_norm, 4),
                retrieval_mode="hybrid",
            )
        )

    fused.sort(key=lambda c: c.rerank_score, reverse=True)
    return fused


def rerank_chunks(
    query: str,
    candidates: Sequence[AdvancedRetrievedChunk],
    top_k: int = 5,
) -> list[AdvancedRetrievedChunk]:
    """Re-score candidate chunks combining RRF rank, vector similarity, and exact term coverage."""
    if not candidates:
        return []

    query_tokens = tokenize_meaningful(query)
    reranked: list[AdvancedRetrievedChunk] = []

    for candidate in candidates:
        lex_score = max(
            candidate.keyword_score,
            compute_lexical_score(query, candidate.content),
        )
        # Density bonus when multiple distinct query terms co-occur inside a concise chunk
        content_lower = candidate.content.lower()
        hits = sum(1 for tok in set(query_tokens) if tok in content_lower)
        term_ratio = hits / max(1, len(set(query_tokens)))
        length_factor = min(1.0, math.log1p(len(candidate.content)) / math.log1p(400))

        final_score = round(
            min(
                1.0,
                (0.45 * candidate.vector_score)
                + (0.35 * lex_score)
                + (0.20 * candidate.rerank_score)
                + (0.10 * term_ratio * length_factor),
            ),
            4,
        )

        reranked.append(
            replace(
                candidate,
                keyword_score=round(lex_score, 4),
                rerank_score=final_score,
                similarity_score=max(candidate.vector_score, final_score),
            )
        )

    reranked.sort(key=lambda c: c.rerank_score, reverse=True)
    return reranked[:top_k]


def advanced_search(
    db: Session,
    current_user: User,
    query: str,
    top_k: int = 5,
    document_ids: list[uuid.UUID] | None = None,
    min_score: float = 0.0,
    search_mode: str = "hybrid",
    use_reranking: bool = True,
    embedder: EmbeddingProvider | None = None,
) -> list[AdvancedRetrievedChunk]:
    """Unified search supporting hybrid (vector + keyword + RRF), pure vector, or keyword."""
    cleaned_query = query.strip()
    if not cleaned_query:
        return []

    candidate_k = max(top_k * 3, 12)

    if search_mode == "keyword":
        hits = keyword_search(
            db=db,
            current_user=current_user,
            query=cleaned_query,
            top_k=candidate_k,
            document_ids=document_ids,
        )
        results = rerank_chunks(cleaned_query, hits, top_k=top_k) if use_reranking else hits[:top_k]
        return [r for r in results if r.similarity_score >= min_score]

    if search_mode == "vector":
        vec_hits = similarity_search(
            db=db,
            current_user=current_user,
            query=cleaned_query,
            top_k=candidate_k if use_reranking else top_k,
            document_ids=document_ids,
            min_score=0.0,
            embedder=embedder,
        )
        wrapped = [
            AdvancedRetrievedChunk(
                chunk_id=h.chunk_id,
                document_id=h.document_id,
                document_title=h.document_title,
                filename=h.filename,
                file_type=h.file_type,
                chunk_index=h.chunk_index,
                page_number=h.page_number,
                sheet_name=h.sheet_name,
                content=h.content,
                similarity_score=h.similarity_score,
                vector_score=h.similarity_score,
                keyword_score=compute_lexical_score(cleaned_query, h.content),
                rerank_score=h.similarity_score,
                retrieval_mode="vector",
            )
            for h in vec_hits
        ]
        results = rerank_chunks(cleaned_query, wrapped, top_k=top_k) if use_reranking else wrapped[:top_k]
        return [r for r in results if r.similarity_score >= min_score]

    # Hybrid Search (Vector + Keyword + RRF + Reranking)
    vec_hits = similarity_search(
        db=db,
        current_user=current_user,
        query=cleaned_query,
        top_k=candidate_k,
        document_ids=document_ids,
        min_score=0.0,
        embedder=embedder,
    )
    kw_hits = keyword_search(
        db=db,
        current_user=current_user,
        query=cleaned_query,
        top_k=candidate_k,
        document_ids=document_ids,
    )
    fused = fuse_with_rrf(vec_hits, kw_hits, query=cleaned_query)
    results = rerank_chunks(cleaned_query, fused, top_k=top_k) if use_reranking else fused[:top_k]

    # Pass threshold if either strong vector match or strong exact keyword match cleared min_score
    return [
        r
        for r in results
        if max(r.vector_score, r.keyword_score, r.rerank_score) >= min_score
    ]
