"""AI Chat endpoints for grounded Q&A, citations, and conversation history."""

import uuid

from fastapi import APIRouter, Depends, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session, sessionmaker

from app.api.deps import get_current_user
from app.api.v1.rag import _optional_embedder
from app.core.database import get_db, get_session_factory
from app.core.rate_limit import rate_limit_chat
from app.models.user import User
from app.rag.advanced import GeminiQueryRewriter, QueryRewriterProvider
from app.rag.embeddings import EmbeddingConfigurationError, EmbeddingProvider
from app.rag.generator import (
    AnswerGeneratorProvider,
    get_answer_generator,
)
from app.schemas.chat import (
    AskQuestionRequest,
    AskQuestionResponse,
    ConversationDetailResponse,
    ConversationSummaryResponse,
    CreateConversationRequest,
    UpdateConversationRequest,
)
from app.services.chat_service import (
    ask_question,
    create_conversation,
    delete_conversation,
    get_conversation_detail,
    list_conversations,
    stream_question_events,
    update_conversation,
    validate_ask_request,
)

router = APIRouter(prefix="/chat", tags=["AI Chat"])


def _optional_generator() -> AnswerGeneratorProvider | None:
    """Return Gemini generator when configured, or None without breaking DI."""
    try:
        return get_answer_generator()
    except EmbeddingConfigurationError:
        return None


def _get_rewriter() -> QueryRewriterProvider:
    """Return Gemini-backed conversational query rewriter (with safe offline fallback)."""
    return GeminiQueryRewriter()


@router.post(
    "/ask",
    response_model=AskQuestionResponse,
    dependencies=[Depends(rate_limit_chat)],
)
def ask_rag_question(
    payload: AskQuestionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    embedder: EmbeddingProvider | None = Depends(_optional_embedder),
    generator: AnswerGeneratorProvider | None = Depends(_optional_generator),
    rewriter: QueryRewriterProvider = Depends(_get_rewriter),
) -> AskQuestionResponse:
    """Ask a question across permitted indexed documents and return cited response."""
    return ask_question(
        db=db,
        current_user=current_user,
        question=payload.question,
        conversation_id=payload.conversation_id,
        document_ids=payload.document_ids,
        embedder=embedder,
        generator=generator,
        rewriter=rewriter,
        client_timezone=payload.client_timezone,
    )


@router.post("/ask/stream", dependencies=[Depends(rate_limit_chat)])
def ask_rag_question_stream(
    payload: AskQuestionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    session_factory: sessionmaker[Session] = Depends(get_session_factory),
    embedder: EmbeddingProvider | None = Depends(_optional_embedder),
    generator: AnswerGeneratorProvider | None = Depends(_optional_generator),
    rewriter: QueryRewriterProvider = Depends(_get_rewriter),
) -> StreamingResponse:
    """Stream LUNA AI Chat tokens via Server-Sent Events and persist final citations."""
    validate_ask_request(
        db=db,
        current_user=current_user,
        question=payload.question,
        conversation_id=payload.conversation_id,
        generator=generator,
    )
    return StreamingResponse(
        stream_question_events(
            session_factory=session_factory,
            user_id=current_user.id,
            question=payload.question,
            conversation_id=payload.conversation_id,
            document_ids=payload.document_ids,
            embedder=embedder,
            generator=generator,
            rewriter=rewriter,
            client_timezone=payload.client_timezone,
        ),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@router.get("/conversations", response_model=list[ConversationSummaryResponse])
def get_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ConversationSummaryResponse]:
    """List all conversations belonging to the current user."""
    return list_conversations(db=db, current_user=current_user)


@router.post(
    "/conversations",
    response_model=ConversationSummaryResponse,
    status_code=status.HTTP_201_CREATED,
)
def new_conversation(
    payload: CreateConversationRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ConversationSummaryResponse:
    """Create a fresh conversation thread."""
    return create_conversation(
        db=db,
        current_user=current_user,
        title=payload.title,
        selected_doc_ids=payload.selected_doc_ids,
    )


@router.get(
    "/conversations/{conversation_id}",
    response_model=ConversationDetailResponse,
)
def read_conversation(
    conversation_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ConversationDetailResponse:
    """Fetch a single conversation and all of its messages."""
    return get_conversation_detail(
        db=db,
        current_user=current_user,
        conversation_id=conversation_id,
    )


@router.patch(
    "/conversations/{conversation_id}",
    response_model=ConversationSummaryResponse,
)
def patch_conversation(
    conversation_id: uuid.UUID,
    payload: UpdateConversationRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ConversationSummaryResponse:
    """Rename a conversation or update its document scope."""
    return update_conversation(
        db=db,
        current_user=current_user,
        conversation_id=conversation_id,
        title=payload.title,
        selected_doc_ids=payload.selected_doc_ids,
    )


@router.delete(
    "/conversations/{conversation_id}",
    status_code=status.HTTP_200_OK,
)
def remove_conversation(
    conversation_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Delete an owned conversation."""
    delete_conversation(
        db=db,
        current_user=current_user,
        conversation_id=conversation_id,
    )
    return {"message": "Conversation deleted successfully."}
