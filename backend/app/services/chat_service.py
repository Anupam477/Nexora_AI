"""Business logic for RAG Q&A, citation mapping, and user-isolated chat history."""

import inspect
import json
import re
import time
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session, sessionmaker

from collections.abc import Iterator, Sequence

from app.core.config import get_settings
from app.core.permissions import indexed_document_filters
from app.models.chat import Conversation, Message
from app.models.document import Document
from app.models.user import User
from app.rag.advanced import (
    GeminiQueryRewriter,
    QueryRewriterProvider,
    advanced_search,
)
from app.rag.embeddings import EmbeddingProvider
from app.rag.generator import AnswerGeneratorProvider
from app.rag.retriever import RetrievedChunk
from app.schemas.chat import (
    AskQuestionResponse,
    CitationItem,
    ConversationDetailResponse,
    ConversationSummaryResponse,
    MessageResponse,
)
from app.services.dashboard_service import log_activity

OUT_OF_CONTEXT_REPLY = (
    "I could not find reliable information related to this question in your "
    "selected documents. Please upload/index a relevant PDF, DOCX, or Excel "
    "file, or ask a question covered by your document content."
)

_NON_ALNUM_RE = re.compile(r"[^\w\s]")
_REPEAT_CHAR_RE = re.compile(r"(.)\1+")
_MATH_EXPR_RE = re.compile(r"^[\d\s+\-*/().%=^?]+$")
_DOC_INTENT_KEYWORDS = frozenset(
    {
        "doc",
        "docs",
        "document",
        "documents",
        "file",
        "files",
        "uploaded",
        "pdf",
        "docx",
        "xlsx",
        "excel",
        "sheet",
        "spreadsheet",
        "policy",
        "policies",
        "handbook",
        "clause",
        "invoice",
        "revenue",
        "budget",
        "sales",
        "target",
        "targets",
        "excerpt",
        "chunk",
        "citation",
        "citations",
        "nexora",
        "q1",
        "q2",
        "q3",
        "q4",
    }
)
_GENERAL_CLOCK_AND_CHAT_KEYWORDS = frozenset(
    {
        "time",
        "date",
        "day",
        "today",
        "todays",
        "year",
        "month",
        "clock",
        "tarikh",
        "din",
        "baje",
        "samay",
        "waqt",
        "weather",
        "mausam",
        "temperature",
        "joke",
        "poem",
        "story",
        "riddle",
        "shayari",
        "shairi",
    }
)
_CASUAL_PHRASES = frozenset(
    {
        "hi",
        "hii",
        "hiii",
        "hlo",
        "helo",
        "hello",
        "helloo",
        "hello there",
        "hey",
        "heyy",
        "hey there",
        "hi there",
        "yo",
        "hola",
        "namaste",
        "good morning",
        "good afternoon",
        "good evening",
        "good night",
        "how are you",
        "how are u",
        "how r u",
        "how are you doing",
        "how do you do",
        "hows it going",
        "how is it going",
        "whats up",
        "what is up",
        "whats going on",
        "wassup",
        "sup",
        "i am fine",
        "im fine",
        "doing good",
        "doing well",
        "thanks",
        "thank you",
        "thank u",
        "thanks a lot",
        "ok thanks",
        "okay thanks",
        "thx",
        "ty",
        "thankyou",
        "ok",
        "okay",
        "k",
        "good",
        "fine",
        "sure",
        "yes",
        "yeah",
        "yep",
        "yup",
        "no",
        "nope",
        "hm",
        "haan",
        "han",
        "ha",
        "hy",
        "hye",
        "gm",
        "gn",
        "good mrng",
        "acha",
        "achha",
        "suno",
        "bro",
        "cool",
        "nice",
        "great",
        "awesome",
        "got it",
        "sounds good",
        "bye",
        "goodbye",
        "see you",
        "who are you",
        "what is your name",
        "whats your name",
        "who created you",
        "who made you",
        "what can you do",
        "help me",
        "can you help me",
        "tell me a joke",
        "kaise ho",
        "kaise ho bhai",
        "kya haal",
        "kya haal hai",
        "kya chal raha hai",
        "aur btao",
        "aur batao",
        "theek hu",
        "sab badhiya",
    }
)
_GREETING_STARTERS = (
    "hi ",
    "hlo ",
    "helo ",
    "hello ",
    "hey ",
    "hy ",
    "namaste ",
    "good morning ",
    "good afternoon ",
    "good evening ",
)


_GENERAL_NON_DOC_TOPICS = _GENERAL_CLOCK_AND_CHAT_KEYWORDS | frozenset(
    {
        "python",
        "javascript",
        "typescript",
        "java",
        "cpp",
        "html",
        "css",
        "react",
        "nextjs",
        "docker",
        "sql",
        "git",
        "algorithm",
        "leetcode",
        "coding",
        "programming",
        "code",
        "email",
        "essay",
        "recipe",
        "workout",
        "diet",
        "cricket",
        "movie",
        "song",
        "lyrics",
        "motivation",
        "motivational",
        "quote",
        "career",
        "interview",
        "translate",
        "calculate",
    }
)
_GENERAL_TASK_PREFIXES = (
    "write a ",
    "write an ",
    "draft a ",
    "compose a ",
    "translate ",
    "explain ",
    "who is ",
    "who was ",
    "capital of ",
    "meaning of ",
    "full form of ",
    "how to create ",
    "how to learn ",
    "how to make ",
    "give me ",
    "suggest ",
    "tell me a ",
)


def _is_casual_chat_message(question: str) -> bool:
    """Detect pure greetings, small-talk, and clock/general prompts that never need RAG."""
    stripped = question.strip()
    if _MATH_EXPR_RE.fullmatch(stripped) and any(ch.isdigit() for ch in stripped):
        return True

    normalized = " ".join(_NON_ALNUM_RE.sub(" ", stripped.lower()).split())
    if not normalized:
        return False
    collapsed = _REPEAT_CHAR_RE.sub(r"\1", normalized)
    if normalized in _CASUAL_PHRASES or collapsed in _CASUAL_PHRASES:
        return True
    words = normalized.split()
    word_set = set(words)
    if _DOC_INTENT_KEYWORDS & word_set:
        return False
    if len(words) <= 5 and any(
        normalized.startswith(prefix) or collapsed.startswith(prefix)
        for prefix in _GREETING_STARTERS
    ):
        return True
    if len(words) <= 10 and (_GENERAL_NON_DOC_TOPICS & word_set):
        return True
    if any(normalized.startswith(prefix) for prefix in _GENERAL_TASK_PREFIXES):
        return True
    return False


_GENERAL_FOLLOWUP_WORDS = frozenset(
    {
        "it",
        "its",
        "that",
        "this",
        "those",
        "these",
        "them",
        "shorter",
        "longer",
        "simpler",
        "easier",
        "more",
        "else",
        "another",
        "again",
        "example",
        "line",
        "step",
        "continue",
        "above",
        "previous",
        "why",
        "how",
    }
)


def _should_skip_rag_for_turn(
    question: str,
    prior_list: Sequence[Message],
    effective_doc_ids: Sequence[uuid.UUID],
) -> bool:
    """Route general chat and true conversational follow-ups without hijacking via documents."""
    if _is_casual_chat_message(question):
        return True
    if effective_doc_ids:
        return False
    words = set(_NON_ALNUM_RE.sub(" ", question.lower()).split())
    if _DOC_INTENT_KEYWORDS & words:
        return False
    last_assistant = next(
        (m for m in reversed(prior_list) if m.role == "assistant"),
        None,
    )
    if last_assistant is not None and not last_assistant.is_grounded:
        if len(words) <= 2 or bool(_GENERAL_FOLLOWUP_WORDS & words):
            return True
    return False


def _has_relevant_chunks(
    chunks: Sequence[RetrievedChunk],
    question: str,
) -> bool:
    """Filter out weak embedding noise so general queries skip extra RAG synthesis."""
    if not chunks:
        return False
    q_words = set(_NON_ALNUM_RE.sub(" ", question.lower()).split())
    if _DOC_INTENT_KEYWORDS & q_words:
        return True
    for chunk in chunks:
        rerank_score = float(getattr(chunk, "rerank_score", 0.0) or 0.0)
        kw_score = float(getattr(chunk, "keyword_score", 0.0) or 0.0)
        vec_score = getattr(chunk, "vector_score", None)
        semantic_score = float(
            chunk.similarity_score if vec_score is None else vec_score
        )
        if kw_score >= 0.35 or rerank_score >= 0.60 or semantic_score >= 0.68:
            return True
    return False


def _has_indexed_documents(
    db: Session,
    current_user: User,
    document_ids: Sequence[uuid.UUID] | None,
) -> bool:
    """Return True if the user has at least one accessible indexed document in scope."""
    doc_id = db.execute(
        select(Document.id)
        .where(*indexed_document_filters(current_user.id, document_ids or None))
        .limit(1)
    ).scalar_one_or_none()
    return doc_id is not None


def _invoke_general_fn(
    fn,
    question: str,
    chat_history: Sequence[tuple[str, str]],
    client_timezone: str | None = None,
):
    """Invoke sync or streaming general-chat method, passing client_timezone when supported."""
    try:
        params = inspect.signature(fn).parameters
    except (TypeError, ValueError):
        params = {}
    if "client_timezone" in params:
        return fn(question, chat_history=chat_history, client_timezone=client_timezone)
    return fn(question, chat_history=chat_history)


def _build_general_response(
    convo_id: uuid.UUID,
    question: str,
    chat_history: Sequence[tuple[str, str]],
    generator: AnswerGeneratorProvider,
    started: float,
    client_timezone: str | None = None,
) -> tuple[Message, str, str]:
    """Generate a ChatGPT-style conversational answer without document citations."""
    general_fn = getattr(generator, "generate_general_answer", None)
    if callable(general_fn):
        text = _invoke_general_fn(
            general_fn,
            question,
            chat_history=chat_history,
            client_timezone=client_timezone,
        )
        model_name = generator.model_name
    else:
        text = OUT_OF_CONTEXT_REPLY
        model_name = "rag-guardrail"

    elapsed_ms = int((time.perf_counter() - started) * 1000)
    msg = Message(
        conversation_id=convo_id,
        role="assistant",
        content=text,
        citations_json=[],
        is_grounded=False,
        latency_ms=elapsed_ms,
        model_name=model_name,
    )
    return msg, "chat_general", "Answered via general conversational AI."


def _derive_title(question: str) -> str:
    """Create a clean conversation title from the initial question."""
    cleaned = " ".join(question.strip().split())
    if len(cleaned) <= 58:
        return cleaned or "New Conversation"
    return cleaned[:55].rstrip() + "..."


def _get_owned_conversation(
    db: Session,
    conversation_id: uuid.UUID,
    current_user: User,
) -> Conversation:
    """Fetch a conversation strictly owned by current_user."""
    convo = db.execute(
        select(Conversation).where(
            Conversation.id == conversation_id,
            Conversation.user_id == current_user.id,
        )
    ).scalar_one_or_none()

    if convo is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found.",
        )
    return convo


def _message_to_response(msg: Message) -> MessageResponse:
    citations = [CitationItem(**item) for item in (msg.citations_json or [])]
    return MessageResponse(
        id=msg.id,
        conversation_id=msg.conversation_id,
        role=msg.role,
        content=msg.content,
        citations=citations,
        is_grounded=msg.is_grounded,
        latency_ms=msg.latency_ms,
        model_name=msg.model_name,
        created_at=msg.created_at,
    )


def _chunks_to_citations(chunks: Sequence[RetrievedChunk]) -> list[dict]:
    citations: list[dict] = []
    for idx, chunk in enumerate(chunks, start=1):
        citations.append(
            CitationItem(
                citation_label=f"S{idx}",
                document_id=chunk.document_id,
                document_title=chunk.document_title,
                filename=chunk.filename,
                file_type=chunk.file_type,
                page_number=chunk.page_number,
                sheet_name=chunk.sheet_name,
                chunk_index=chunk.chunk_index,
                excerpt=chunk.content,
                similarity_score=chunk.similarity_score,
            ).model_dump(mode="json")
        )
    return citations


_CITATION_BRACKET_RE = re.compile(r"\[(S\d+(?:\s*,\s*S\d+)*)\]")
_OUT_OF_CONTEXT_PHRASES = (
    "could not find this information",
    "could not find reliable information",
    "do not contain the answer",
    "does not contain enough information",
)


def _extract_cited_answer_and_citations(
    answer_text: str,
    chunks: Sequence[RetrievedChunk],
) -> tuple[str, list[dict], bool]:
    """Keep only sources actually cited via [S#] and re-number labels sequentially."""
    if not chunks:
        return answer_text, [], False

    cited_indices: list[int] = []
    seen_indices: set[int] = set()

    for match in _CITATION_BRACKET_RE.finditer(answer_text):
        for raw_num in re.findall(r"S(\d+)", match.group(1)):
            idx = int(raw_num)
            if 1 <= idx <= len(chunks) and idx not in seen_indices:
                seen_indices.add(idx)
                cited_indices.append(idx)

    if cited_indices:
        old_to_new = {
            old_idx: new_idx for new_idx, old_idx in enumerate(cited_indices, start=1)
        }
        selected_chunks = [chunks[idx - 1] for idx in cited_indices]

        def _rewrite_bracket(match: re.Match[str]) -> str:
            rebuilt: list[str] = []
            local_seen: set[int] = set()
            for raw_num in re.findall(r"S(\d+)", match.group(1)):
                idx = int(raw_num)
                mapped = old_to_new.get(idx)
                if mapped is not None and mapped not in local_seen:
                    local_seen.add(mapped)
                    rebuilt.append(f"S{mapped}")
            return f"[{', '.join(rebuilt)}]" if rebuilt else match.group(0)

        normalized_answer = _CITATION_BRACKET_RE.sub(_rewrite_bracket, answer_text)
        return normalized_answer, _chunks_to_citations(selected_chunks), True

    lowered = answer_text.lower()
    if any(phrase in lowered for phrase in _OUT_OF_CONTEXT_PHRASES):
        return answer_text, [], False

    # Fallback when grounded response omitted inline [S#] markers: attach primary chunk only
    return answer_text, _chunks_to_citations([chunks[0]]), True


def create_conversation(
    db: Session,
    current_user: User,
    title: str | None = None,
    selected_doc_ids: list[uuid.UUID] | None = None,
) -> ConversationSummaryResponse:
    """Create an empty conversation thread for current_user."""
    clean_title = (title or "").strip() or "New Conversation"
    doc_id_strs = [str(doc_id) for doc_id in (selected_doc_ids or [])]

    convo = Conversation(
        user_id=current_user.id,
        title=clean_title[:200],
        selected_doc_ids=doc_id_strs,
    )
    db.add(convo)
    db.commit()
    db.refresh(convo)

    return ConversationSummaryResponse(
        id=convo.id,
        title=convo.title,
        selected_doc_ids=[uuid.UUID(d) for d in convo.selected_doc_ids],
        message_count=0,
        last_message_preview=None,
        created_at=convo.created_at,
        updated_at=convo.updated_at,
    )


def list_conversations(
    db: Session,
    current_user: User,
) -> list[ConversationSummaryResponse]:
    """List all conversations belonging to current_user ordered by most recent."""
    convos = db.execute(
        select(Conversation)
        .where(Conversation.user_id == current_user.id)
        .order_by(desc(Conversation.updated_at))
    ).scalars().all()
    if not convos:
        return []

    convo_ids = [c.id for c in convos]
    msg_counts = dict(
        db.execute(
            select(Message.conversation_id, func.count(Message.id))
            .where(Message.conversation_id.in_(convo_ids))
            .group_by(Message.conversation_id)
        ).all()
    )

    ranked_msgs = (
        select(
            Message.conversation_id.label("conversation_id"),
            Message.content.label("content"),
            func.row_number()
            .over(partition_by=Message.conversation_id, order_by=desc(Message.created_at))
            .label("rn"),
        )
        .where(Message.conversation_id.in_(convo_ids))
        .subquery()
    )
    last_msg_map = dict(
        db.execute(
            select(ranked_msgs.c.conversation_id, ranked_msgs.c.content).where(
                ranked_msgs.c.rn == 1
            )
        ).all()
    )

    summaries: list[ConversationSummaryResponse] = []
    for convo in convos:
        last_content = last_msg_map.get(convo.id)
        preview = None
        if last_content is not None:
            raw = " ".join(last_content.split())
            preview = raw[:110] + "..." if len(raw) > 110 else raw

        summaries.append(
            ConversationSummaryResponse(
                id=convo.id,
                title=convo.title,
                selected_doc_ids=[uuid.UUID(d) for d in (convo.selected_doc_ids or [])],
                message_count=int(msg_counts.get(convo.id, 0)),
                last_message_preview=preview,
                created_at=convo.created_at,
                updated_at=convo.updated_at,
            )
        )
    return summaries


def get_conversation_detail(
    db: Session,
    current_user: User,
    conversation_id: uuid.UUID,
) -> ConversationDetailResponse:
    """Return a conversation and all ordered messages owned by current_user."""
    convo = _get_owned_conversation(db, conversation_id, current_user)
    messages = db.execute(
        select(Message)
        .where(Message.conversation_id == convo.id)
        .order_by(Message.created_at)
    ).scalars().all()

    return ConversationDetailResponse(
        id=convo.id,
        title=convo.title,
        selected_doc_ids=[uuid.UUID(d) for d in (convo.selected_doc_ids or [])],
        messages=[_message_to_response(m) for m in messages],
        created_at=convo.created_at,
        updated_at=convo.updated_at,
    )


def update_conversation(
    db: Session,
    current_user: User,
    conversation_id: uuid.UUID,
    title: str | None = None,
    selected_doc_ids: list[uuid.UUID] | None = None,
) -> ConversationSummaryResponse:
    """Rename a conversation or update its document filter scope."""
    convo = _get_owned_conversation(db, conversation_id, current_user)
    if title is not None:
        cleaned = title.strip()
        if not cleaned:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Conversation title cannot be empty.",
            )
        convo.title = cleaned[:200]
    if selected_doc_ids is not None:
        convo.selected_doc_ids = [str(d) for d in selected_doc_ids]

    convo.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(convo)

    msg_count = db.execute(
        select(func.count(Message.id)).where(Message.conversation_id == convo.id)
    ).scalar_one()
    return ConversationSummaryResponse(
        id=convo.id,
        title=convo.title,
        selected_doc_ids=[uuid.UUID(d) for d in (convo.selected_doc_ids or [])],
        message_count=int(msg_count),
        last_message_preview=None,
        created_at=convo.created_at,
        updated_at=convo.updated_at,
    )


def delete_conversation(
    db: Session,
    current_user: User,
    conversation_id: uuid.UUID,
) -> None:
    """Delete an owned conversation and its messages."""
    convo = _get_owned_conversation(db, conversation_id, current_user)
    db.delete(convo)
    db.commit()


_OUT_OF_CONTEXT_PREFIX_LEN = 60


@dataclass
class _PreparedChatTurn:
    convo: Conversation
    user_msg: Message
    cleaned_question: str
    chat_history: list[tuple[str, str]]
    chunks: Sequence[RetrievedChunk]
    rewritten_display: str | None
    started: float


def validate_ask_request(
    db: Session,
    current_user: User,
    question: str,
    conversation_id: uuid.UUID | None,
    generator: AnswerGeneratorProvider | None,
) -> str:
    """Validate incoming chat request synchronously before any SSE stream begins."""
    cleaned_question = question.strip()
    if len(cleaned_question) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Question must be at least 2 characters long.",
        )
    if generator is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="GEMINI_API_KEY is missing. Set your API key in backend/.env to generate AI answers.",
        )
    if conversation_id is not None:
        _get_owned_conversation(db, conversation_id, current_user)
    return cleaned_question


def _prepare_chat_turn(
    db: Session,
    current_user: User,
    question: str,
    conversation_id: uuid.UUID | None,
    document_ids: list[uuid.UUID] | None,
    embedder: EmbeddingProvider | None,
    generator: AnswerGeneratorProvider | None,
    rewriter: QueryRewriterProvider | None = None,
) -> _PreparedChatTurn:
    """Persist the user turn and resolve retrieval context cleanly for sync and streaming flows."""
    settings = get_settings()
    cleaned_question = validate_ask_request(
        db=db,
        current_user=current_user,
        question=question,
        conversation_id=conversation_id,
        generator=generator,
    )

    if conversation_id is not None:
        convo = _get_owned_conversation(db, conversation_id, current_user)
        if convo.title == "New Conversation":
            convo.title = _derive_title(cleaned_question)
        if document_ids is not None:
            convo.selected_doc_ids = [str(d) for d in document_ids]
        effective_doc_ids = (
            document_ids
            if document_ids is not None
            else [uuid.UUID(d) for d in (convo.selected_doc_ids or [])]
        )
    else:
        effective_doc_ids = document_ids or []
        convo = Conversation(
            user_id=current_user.id,
            title=_derive_title(cleaned_question),
            selected_doc_ids=[str(d) for d in effective_doc_ids],
        )
        db.add(convo)
        db.flush()

    prior_messages = db.execute(
        select(Message)
        .where(Message.conversation_id == convo.id)
        .order_by(desc(Message.created_at))
        .limit(6)
    ).scalars().all()
    prior_list = list(reversed(prior_messages))
    chat_history = [(m.role, m.content) for m in prior_list]
    has_grounded_history = any(m.role == "assistant" and m.is_grounded for m in prior_list)

    user_msg = Message(
        conversation_id=convo.id,
        role="user",
        content=cleaned_question,
        citations_json=[],
        is_grounded=True,
    )
    db.add(user_msg)
    db.flush()

    started = time.perf_counter()
    rewritten_display: str | None = None
    skip_rag = _should_skip_rag_for_turn(
        cleaned_question, prior_list, effective_doc_ids
    ) or not _has_indexed_documents(
        db=db,
        current_user=current_user,
        document_ids=effective_doc_ids,
    )

    chunks: Sequence[RetrievedChunk] = []
    if not skip_rag:
        active_rewriter = rewriter or GeminiQueryRewriter()
        rewritten = active_rewriter.rewrite(
            cleaned_question, chat_history if has_grounded_history else ()
        )
        search_query = rewritten if rewritten else cleaned_question
        if search_query.lower() != cleaned_question.lower():
            rewritten_display = search_query

        chunks = advanced_search(
            db=db,
            current_user=current_user,
            query=search_query,
            top_k=settings.RAG_TOP_K,
            document_ids=effective_doc_ids or None,
            min_score=settings.RAG_MIN_SIMILARITY_SCORE,
            search_mode="hybrid",
            use_reranking=True,
            embedder=embedder,
        )
        if not _has_relevant_chunks(chunks, cleaned_question):
            chunks = []

    return _PreparedChatTurn(
        convo=convo,
        user_msg=user_msg,
        cleaned_question=cleaned_question,
        chat_history=chat_history,
        chunks=chunks,
        rewritten_display=rewritten_display,
        started=started,
    )


def _commit_assistant_response(
    db: Session,
    current_user: User,
    turn: _PreparedChatTurn,
    assistant_msg: Message,
    action_name: str,
    action_desc: str,
    retrieval_mode: str,
) -> AskQuestionResponse:
    """Persist assistant turn, update timestamps, log activity, and return response DTO."""
    db.add(assistant_msg)
    turn.convo.updated_at = datetime.now(timezone.utc)
    log_activity(
        db=db,
        user_id=current_user.id,
        action=action_name,
        description=action_desc,
        resource_type="chat",
        resource_id=str(turn.convo.id),
        commit=False,
    )
    db.commit()
    db.refresh(turn.convo)
    db.refresh(turn.user_msg)
    db.refresh(assistant_msg)

    return AskQuestionResponse(
        conversation_id=turn.convo.id,
        conversation_title=turn.convo.title,
        rewritten_query=turn.rewritten_display,
        retrieval_mode=retrieval_mode,
        user_message=_message_to_response(turn.user_msg),
        assistant_message=_message_to_response(assistant_msg),
    )


def _iter_general_deltas(
    generator: AnswerGeneratorProvider,
    question: str,
    chat_history: Sequence[tuple[str, str]],
    client_timezone: str | None = None,
) -> Iterator[str]:
    """Stream general chat tokens when supported, or yield clean single fallback text."""
    stream_fn = getattr(generator, "stream_general_answer", None)
    if callable(stream_fn):
        yield from _invoke_general_fn(
            stream_fn,
            question,
            chat_history=chat_history,
            client_timezone=client_timezone,
        )
        return
    general_fn = getattr(generator, "generate_general_answer", None)
    if callable(general_fn):
        yield _invoke_general_fn(
            general_fn,
            question,
            chat_history=chat_history,
            client_timezone=client_timezone,
        )
        return
    yield OUT_OF_CONTEXT_REPLY


def _iter_rag_deltas(
    generator: AnswerGeneratorProvider,
    question: str,
    chunks: Sequence[RetrievedChunk],
    chat_history: Sequence[tuple[str, str]],
) -> Iterator[str]:
    """Stream document-grounded tokens when supported, or yield single generated answer."""
    stream_fn = getattr(generator, "stream_answer", None)
    if callable(stream_fn):
        yield from stream_fn(question, chunks=chunks, chat_history=chat_history)
        return
    yield generator.generate_answer(
        question=question,
        chunks=chunks,
        chat_history=chat_history,
    )


def _sse_event(payload: dict) -> str:
    return f"data: {json.dumps(payload)}\n\n"


def _cleanup_failed_stream_turn(
    session_factory: sessionmaker[Session],
    convo_id: uuid.UUID,
    user_msg_id: uuid.UUID,
    delete_empty_convo: bool,
) -> None:
    """Remove orphaned user message (and empty newly-created thread) if SSE Phase 2 fails."""
    try:
        with session_factory() as db:
            user_msg = db.get(Message, user_msg_id)
            if user_msg is not None:
                db.delete(user_msg)
                db.flush()
            if delete_empty_convo:
                convo = db.get(Conversation, convo_id)
                if convo is not None:
                    has_messages = (
                        db.query(Message.id)
                        .filter(Message.conversation_id == convo_id)
                        .first()
                        is not None
                    )
                    if not has_messages:
                        db.delete(convo)
            db.commit()
    except Exception:
        pass


def ask_question(
    db: Session,
    current_user: User,
    question: str,
    conversation_id: uuid.UUID | None,
    document_ids: list[uuid.UUID] | None,
    embedder: EmbeddingProvider | None,
    generator: AnswerGeneratorProvider | None,
    rewriter: QueryRewriterProvider | None = None,
    client_timezone: str | None = None,
) -> AskQuestionResponse:
    """Run RAG retrieval + Gemini grounded answer generation and persist chat messages."""
    turn = _prepare_chat_turn(
        db=db,
        current_user=current_user,
        question=question,
        conversation_id=conversation_id,
        document_ids=document_ids,
        embedder=embedder,
        generator=generator,
        rewriter=rewriter,
    )
    assert generator is not None

    retrieval_mode = "general"
    if not turn.chunks:
        assistant_msg, action_name, action_desc = _build_general_response(
            convo_id=turn.convo.id,
            question=turn.cleaned_question,
            chat_history=turn.chat_history,
            generator=generator,
            started=turn.started,
            client_timezone=client_timezone,
        )
    else:
        raw_answer = generator.generate_answer(
            question=turn.cleaned_question,
            chunks=turn.chunks,
            chat_history=turn.chat_history,
        )
        answer_text, cited_items, is_grounded = _extract_cited_answer_and_citations(
            raw_answer, turn.chunks
        )
        if not is_grounded:
            assistant_msg, action_name, action_desc = _build_general_response(
                convo_id=turn.convo.id,
                question=turn.cleaned_question,
                chat_history=turn.chat_history,
                generator=generator,
                started=turn.started,
                client_timezone=client_timezone,
            )
        else:
            retrieval_mode = "hybrid"
            elapsed_ms = int((time.perf_counter() - turn.started) * 1000)
            assistant_msg = Message(
                conversation_id=turn.convo.id,
                role="assistant",
                content=answer_text,
                citations_json=cited_items,
                is_grounded=True,
                latency_ms=elapsed_ms,
                model_name=generator.model_name,
            )
            action_name = "chat_asked"
            action_desc = f"Asked AI Chat ({len(cited_items)} cited source(s))."

    return _commit_assistant_response(
        db=db,
        current_user=current_user,
        turn=turn,
        assistant_msg=assistant_msg,
        action_name=action_name,
        action_desc=action_desc,
        retrieval_mode=retrieval_mode,
    )


def stream_question_events(
    session_factory: sessionmaker[Session],
    user_id: uuid.UUID,
    question: str,
    conversation_id: uuid.UUID | None,
    document_ids: list[uuid.UUID] | None,
    embedder: EmbeddingProvider | None,
    generator: AnswerGeneratorProvider | None,
    rewriter: QueryRewriterProvider | None = None,
    client_timezone: str | None = None,
) -> Iterator[str]:
    """Stream SSE deltas cleanly without holding any DB connection open during LLM generation."""
    if generator is None:
        yield _sse_event(
            {"type": "error", "detail": "Chat streaming is unavailable right now."}
        )
        return

    # Phase 1: Short-lived DB transaction to save user turn & retrieve relevant chunks, then release.
    try:
        with session_factory() as db:
            current_user = db.get(User, user_id)
            if current_user is None:
                yield _sse_event({"type": "error", "detail": "Authenticated user not found."})
                return

            turn = _prepare_chat_turn(
                db=db,
                current_user=current_user,
                question=question,
                conversation_id=conversation_id,
                document_ids=document_ids,
                embedder=embedder,
                generator=generator,
                rewriter=rewriter,
            )
            turn.convo.updated_at = datetime.now(timezone.utc)
            db.commit()
            db.refresh(turn.convo)
            db.refresh(turn.user_msg)

            convo_id = turn.convo.id
            convo_title = turn.convo.title
            user_msg_id = turn.user_msg.id
            created_new_convo = conversation_id is None
            user_msg_dto = _message_to_response(turn.user_msg)
            cleaned_question = turn.cleaned_question
            chat_history = list(turn.chat_history)
            chunks = list(turn.chunks)
            rewritten_display = turn.rewritten_display
            started = turn.started
    except HTTPException as exc:
        yield _sse_event({"type": "error", "detail": str(exc.detail)})
        return
    except Exception as exc:
        yield _sse_event(
            {"type": "error", "detail": str(exc) or "Failed to prepare chat stream."}
        )
        return

    # Phase 2: Stream Gemini tokens with ZERO database connections held open.
    try:
        yield _sse_event(
            {
                "type": "meta",
                "conversation_id": str(convo_id),
                "conversation_title": convo_title,
                "rewritten_query": rewritten_display,
                "retrieval_mode": "hybrid" if chunks else "general",
                "user_message": user_msg_dto.model_dump(mode="json"),
            }
        )

        retrieval_mode = "general"
        citations_json: list[dict] = []
        is_grounded = False
        model_name = generator.model_name
        action_name = "chat_general"
        action_desc = "Chatted with Luna AI (general conversation)."

        if not chunks:
            parts: list[str] = []
            for delta in _iter_general_deltas(
                generator,
                cleaned_question,
                chat_history,
                client_timezone=client_timezone,
            ):
                parts.append(delta)
                yield _sse_event({"type": "delta", "content": delta})

            answer_text = "".join(parts).strip()
            if not (
                callable(getattr(generator, "generate_general_answer", None))
                or callable(getattr(generator, "stream_general_answer", None))
            ):
                model_name = "rag-guardrail"
        else:
            rag_parts: list[str] = []
            prefix_flushed = False
            prefix_buf = ""
            fell_back_to_general = False

            for delta in _iter_rag_deltas(
                generator, cleaned_question, chunks, chat_history
            ):
                if prefix_flushed:
                    rag_parts.append(delta)
                    yield _sse_event({"type": "delta", "content": delta})
                    continue

                prefix_buf += delta
                lowered = prefix_buf.lower()
                if any(phrase in lowered for phrase in _OUT_OF_CONTEXT_PHRASES):
                    fell_back_to_general = True
                    break

                if len(prefix_buf) >= _OUT_OF_CONTEXT_PREFIX_LEN:
                    prefix_flushed = True
                    rag_parts.append(prefix_buf)
                    yield _sse_event({"type": "delta", "content": prefix_buf})
                    prefix_buf = ""

            if not fell_back_to_general and prefix_buf and not prefix_flushed:
                if any(
                    phrase in prefix_buf.lower() for phrase in _OUT_OF_CONTEXT_PHRASES
                ):
                    fell_back_to_general = True
                else:
                    rag_parts.append(prefix_buf)
                    yield _sse_event({"type": "delta", "content": prefix_buf})

            if fell_back_to_general:
                gen_parts: list[str] = []
                for delta in _iter_general_deltas(
                    generator,
                    cleaned_question,
                    chat_history,
                    client_timezone=client_timezone,
                ):
                    gen_parts.append(delta)
                    yield _sse_event({"type": "delta", "content": delta})
                answer_text = "".join(gen_parts).strip()
            else:
                raw_answer = "".join(rag_parts).strip()
                answer_text, citations_json, is_grounded = (
                    _extract_cited_answer_and_citations(raw_answer, chunks)
                )
                if is_grounded:
                    retrieval_mode = "hybrid"
                    action_name = "chat_asked"
                    action_desc = f"Asked AI Chat ({len(citations_json)} cited source(s))."
                else:
                    gen_fn = getattr(generator, "generate_general_answer", None)
                    if callable(gen_fn):
                        answer_text = _invoke_general_fn(
                            gen_fn,
                            cleaned_question,
                            chat_history=chat_history,
                            client_timezone=client_timezone,
                        )
                    else:
                        answer_text = OUT_OF_CONTEXT_REPLY
                        model_name = "rag-guardrail"

        elapsed_ms = int((time.perf_counter() - started) * 1000)

        # Phase 3: Open a brief DB session solely to persist the completed assistant message.
        with session_factory() as db:
            convo = db.get(Conversation, convo_id)
            user_msg = db.get(Message, user_msg_id)
            if convo is None or user_msg is None:
                yield _sse_event({"type": "error", "detail": "Conversation no longer exists."})
                return

            assistant_msg = Message(
                conversation_id=convo_id,
                role="assistant",
                content=answer_text,
                citations_json=citations_json,
                is_grounded=is_grounded,
                latency_ms=elapsed_ms,
                model_name=model_name,
            )
            db.add(assistant_msg)
            convo.updated_at = datetime.now(timezone.utc)
            log_activity(
                db=db,
                user_id=user_id,
                action=action_name,
                description=action_desc,
                resource_type="chat",
                resource_id=str(convo_id),
                commit=False,
            )
            db.commit()
            db.refresh(convo)
            db.refresh(user_msg)
            db.refresh(assistant_msg)

            response_dto = AskQuestionResponse(
                conversation_id=convo.id,
                conversation_title=convo.title,
                rewritten_query=rewritten_display,
                retrieval_mode=retrieval_mode,
                user_message=_message_to_response(user_msg),
                assistant_message=_message_to_response(assistant_msg),
            )

        yield _sse_event(
            {"type": "done", "response": response_dto.model_dump(mode="json")}
        )
    except GeneratorExit:
        return
    except HTTPException as exc:
        _cleanup_failed_stream_turn(
            session_factory,
            convo_id,
            user_msg_id,
            delete_empty_convo=created_new_convo,
        )
        yield _sse_event({"type": "error", "detail": str(exc.detail)})
    except Exception as exc:
        _cleanup_failed_stream_turn(
            session_factory,
            convo_id,
            user_msg_id,
            delete_empty_convo=created_new_convo,
        )
        yield _sse_event(
            {"type": "error", "detail": str(exc) or "Failed to generate answer."}
        )
