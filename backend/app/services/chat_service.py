"""Business logic for RAG Q&A, citation mapping, and user-isolated chat history."""

import time
import uuid
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from collections.abc import Sequence

from app.core.config import get_settings
from app.models.chat import Conversation, Message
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
    "Mujhe aapke selected documents mein is question se related koi reliable "
    "information nahi mili. Kripya relevant PDF, DOCX, ya Excel file upload/index "
    "karein ya document content se juda question poochhein."
)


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
            detail="Conversation nahi mili.",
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

    summaries: list[ConversationSummaryResponse] = []
    for convo in convos:
        msg_count = db.execute(
            select(func.count(Message.id)).where(Message.conversation_id == convo.id)
        ).scalar_one()
        last_msg = db.execute(
            select(Message)
            .where(Message.conversation_id == convo.id)
            .order_by(desc(Message.created_at))
            .limit(1)
        ).scalar_one_or_none()

        preview = None
        if last_msg is not None:
            raw = " ".join(last_msg.content.split())
            preview = raw[:110] + "..." if len(raw) > 110 else raw

        summaries.append(
            ConversationSummaryResponse(
                id=convo.id,
                title=convo.title,
                selected_doc_ids=[uuid.UUID(d) for d in (convo.selected_doc_ids or [])],
                message_count=int(msg_count),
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
                detail="Conversation title khali nahi ho sakta.",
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


def ask_question(
    db: Session,
    current_user: User,
    question: str,
    conversation_id: uuid.UUID | None,
    document_ids: list[uuid.UUID] | None,
    embedder: EmbeddingProvider | None,
    generator: AnswerGeneratorProvider | None,
    rewriter: QueryRewriterProvider | None = None,
) -> AskQuestionResponse:
    """Run RAG retrieval + Gemini grounded answer generation and persist chat messages."""
    settings = get_settings()
    cleaned_question = question.strip()
    if len(cleaned_question) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Question kam se kam 2 characters ka hona chahiye.",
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

    # Load prior turns for conversational continuity before saving current user turn
    prior_messages = db.execute(
        select(Message)
        .where(Message.conversation_id == convo.id)
        .order_by(desc(Message.created_at))
        .limit(6)
    ).scalars().all()
    chat_history = [(m.role, m.content) for m in reversed(prior_messages)]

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
    active_rewriter = rewriter or GeminiQueryRewriter()
    rewritten = active_rewriter.rewrite(cleaned_question, chat_history)
    search_query = rewritten if rewritten else cleaned_question
    rewritten_display = (
        search_query if search_query.lower() != cleaned_question.lower() else None
    )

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

    if not chunks:
        elapsed_ms = int((time.perf_counter() - started) * 1000)
        assistant_msg = Message(
            conversation_id=convo.id,
            role="assistant",
            content=OUT_OF_CONTEXT_REPLY,
            citations_json=[],
            is_grounded=False,
            latency_ms=elapsed_ms,
            model_name="rag-guardrail",
        )
        action_name = "chat_out_of_context"
        action_desc = "Question had no matching context in indexed documents."
    else:
        if generator is None:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="GEMINI_API_KEY missing hai. Answer generate karne ke liye backend/.env mein API key set karein.",
            )
        answer_text = generator.generate_answer(
            question=cleaned_question,
            chunks=chunks,
            chat_history=chat_history,
        )
        elapsed_ms = int((time.perf_counter() - started) * 1000)
        assistant_msg = Message(
            conversation_id=convo.id,
            role="assistant",
            content=answer_text,
            citations_json=_chunks_to_citations(chunks),
            is_grounded=True,
            latency_ms=elapsed_ms,
            model_name=generator.model_name,
        )
        action_name = "chat_asked"
        action_desc = f"Asked AI Chat ({len(chunks)} cited source(s))."

    db.add(assistant_msg)
    convo.updated_at = datetime.now(timezone.utc)
    log_activity(
        db=db,
        user_id=current_user.id,
        action=action_name,
        description=action_desc,
        resource_type="chat",
        resource_id=str(convo.id),
        commit=False,
    )
    db.commit()
    db.refresh(convo)
    db.refresh(user_msg)
    db.refresh(assistant_msg)

    return AskQuestionResponse(
        conversation_id=convo.id,
        conversation_title=convo.title,
        rewritten_query=rewritten_display,
        retrieval_mode="hybrid",
        user_message=_message_to_response(user_msg),
        assistant_message=_message_to_response(assistant_msg),
    )
