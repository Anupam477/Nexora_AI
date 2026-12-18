"""Tests for Phase 8 AI Chat Q&A, citations, out-of-context guardrails, and history."""

import json
from io import BytesIO
from pathlib import Path
import uuid

import numpy as np
import pytest
from docx import Document as DocxDocument
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.v1.chat import _optional_generator
from app.api.v1.rag import _optional_embedder
from app.core.config import get_settings
from app.core.database import Base, get_db, get_session_factory
from app.main import app
from app.rag.advanced import AdvancedRetrievedChunk, GeminiQueryRewriter, needs_query_rewrite
from app.rag.embeddings import build_fast_thinking_config, l2_normalize
from app.rag.generator import (
    AnswerGenerationError,
    GeminiAnswerGenerator,
    build_general_system_instruction,
)
from app.rag.retriever import RetrievedChunk
from app.services.chat_service import (
    _extract_cited_answer_and_citations,
    _has_relevant_chunks,
    _is_casual_chat_message,
)


class ChatTopicEmbedder:
    """Deterministic 768-dim topic embedder tracking query calls and topic matching."""

    def __init__(self) -> None:
        self.query_calls = 0

    @staticmethod
    def _encode(text: str) -> list[float]:
        vec = np.zeros(768, dtype=np.float64)
        lower = text.lower()
        if "revenue" in lower or "q4" in lower or "growth" in lower:
            vec[0] = 1.0
        elif "cricket" in lower or "weather" in lower:
            vec[5] = 1.0
        else:
            vec[1] = 1.0
        return l2_normalize(vec.tolist())

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return [self._encode(t) for t in texts]

    def embed_query(self, query: str) -> list[float]:
        self.query_calls += 1
        return self._encode(query)


class FakeAnswerGenerator:
    """Offline dual-mode generator supporting grounded RAG and general AI chat."""

    model_name = "gemini-2.5-flash-test"

    def __init__(self) -> None:
        self.last_history: list[tuple[str, str]] = []
        self.general_calls = 0
        self.rag_calls = 0

    def generate_answer(self, question: str, chunks, chat_history=()) -> str:
        self.rag_calls += 1
        self.last_history = list(chat_history)
        top = chunks[0]
        return f"Based on {top.filename} (Page {top.page_number}), Q4 revenue grew 28% [S1]."

    def generate_general_answer(self, question: str, chat_history=()) -> str:
        self.general_calls += 1
        self.last_history = list(chat_history)
        return f"Hello! Here is a helpful general response for: {question}"

    def stream_answer(self, question: str, chunks, chat_history=()):
        full = self.generate_answer(question, chunks, chat_history=chat_history)
        mid = len(full) // 2
        yield full[:mid]
        yield full[mid:]

    def stream_general_answer(self, question: str, chat_history=()):
        full = self.generate_general_answer(question, chat_history=chat_history)
        mid = len(full) // 2
        yield full[:mid]
        yield full[mid:]


@pytest.fixture
def chat_env(tmp_path: Path, monkeypatch):
    """Isolated SQLite DB + deterministic embedder/generator overrides."""
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    monkeypatch.setenv("UPLOAD_DIR", str(tmp_path))
    monkeypatch.setenv("GEMINI_API_KEY", "")
    get_settings.cache_clear()

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    fake_embedder = ChatTopicEmbedder()
    fake_gen = FakeAnswerGenerator()
    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_session_factory] = lambda: TestingSessionLocal
    app.dependency_overrides[_optional_embedder] = lambda: fake_embedder
    app.dependency_overrides[_optional_generator] = lambda: fake_gen

    with TestClient(app) as client:
        yield client, fake_gen, fake_embedder

    app.dependency_overrides.clear()
    get_settings.cache_clear()
    Base.metadata.drop_all(bind=engine)


def _register_headers(client: TestClient, name: str, email: str) -> dict[str, str]:
    res = client.post(
        "/api/v1/auth/register",
        json={"full_name": name, "email": email, "password": "Password123"},
    )
    assert res.status_code == 201
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def _make_docx(text: str) -> bytes:
    doc = DocxDocument()
    doc.add_paragraph(text)
    buf = BytesIO()
    doc.save(buf)
    return buf.getvalue()


def test_chat_qa_citations_followup_and_out_of_context(chat_env) -> None:
    """Verify dual-mode routing: casual chat without embeddings, cited RAG Q&A, and general fallback."""
    client, fake_gen, fake_embedder = chat_env
    headers = _register_headers(client, "Anupam", "anupam@nexora.ai")

    # 0. Casual chat & zero-doc questions skip embeddings cleanly and use general AI mode
    casual_0 = client.post(
        "/api/v1/chat/ask",
        headers=headers,
        json={"question": "Hello, how are you?"},
    )
    assert casual_0.status_code == 200
    assert casual_0.json()["retrieval_mode"] == "general"
    assert casual_0.json()["assistant_message"]["citations"] == []
    assert casual_0.json()["assistant_message"]["is_grounded"] is False
    assert fake_embedder.query_calls == 0

    general_no_docs = client.post(
        "/api/v1/chat/ask",
        headers=headers,
        json={"question": "Explain Python list comprehensions simply"},
    )
    assert general_no_docs.status_code == 200
    assert general_no_docs.json()["retrieval_mode"] == "general"
    assert fake_embedder.query_calls == 0

    up = client.post(
        "/api/v1/documents/upload",
        headers=headers,
        files={
            "file": (
                "q4_financials.docx",
                _make_docx("Q4 revenue reached 14.8M with 28% YoY growth."),
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )
    doc_id = up.json()["id"]
    assert client.post(f"/api/v1/rag/documents/{doc_id}/index", headers=headers).status_code == 200

    # 1. Casual greeting even with indexed docs skips embedding API calls
    casual_with_docs = client.post(
        "/api/v1/chat/ask",
        headers=headers,
        json={"question": "Hey good morning!"},
    )
    assert casual_with_docs.status_code == 200
    assert casual_with_docs.json()["retrieval_mode"] == "general"
    assert fake_embedder.query_calls == 0

    # 2. Grounded document question triggers hybrid RAG and citations
    ask1 = client.post(
        "/api/v1/chat/ask",
        headers=headers,
        json={"question": "What was the Q4 revenue growth?"},
    )
    assert ask1.status_code == 200
    data1 = ask1.json()
    convo_id = data1["conversation_id"]
    assert data1["retrieval_mode"] == "hybrid"
    assert data1["assistant_message"]["is_grounded"] is True
    assert "[S1]" in data1["assistant_message"]["content"]
    assert data1["assistant_message"]["citations"][0]["filename"] == "q4_financials.docx"
    assert data1["assistant_message"]["citations"][0]["page_number"] == 1
    assert fake_embedder.query_calls == 1

    # 3. Follow-up passes prior turns in chat_history
    ask2 = client.post(
        "/api/v1/chat/ask",
        headers=headers,
        json={
            "question": "Can you summarize that Q4 growth number?",
            "conversation_id": convo_id,
        },
    )
    assert ask2.status_code == 200
    assert len(fake_gen.last_history) == 2

    # 4. Question unrelated to documents falls back smoothly to general conversational AI
    ask_off = client.post(
        "/api/v1/chat/ask",
        headers=headers,
        json={
            "question": "Who won yesterday's cricket match?",
            "conversation_id": convo_id,
        },
    )
    assert ask_off.status_code == 200
    off_payload = ask_off.json()
    assert off_payload["retrieval_mode"] == "general"
    off_msg = off_payload["assistant_message"]
    assert off_msg["is_grounded"] is False
    assert off_msg["citations"] == []
    assert off_msg["model_name"] == fake_gen.model_name


def test_conversation_management_and_user_isolation(chat_env) -> None:
    """Ensure users cannot access or mutate each other's conversations."""
    client, _, _ = chat_env
    headers_a = _register_headers(client, "User A", "a@nexora.ai")
    headers_b = _register_headers(client, "User B", "b@nexora.ai")

    created = client.post(
        "/api/v1/chat/conversations",
        headers=headers_a,
        json={"title": "Finance Thread"},
    )
    assert created.status_code == 201
    convo_id = created.json()["id"]

    # Rename as owner
    renamed = client.patch(
        f"/api/v1/chat/conversations/{convo_id}",
        headers=headers_a,
        json={"title": "Q4 Audit Thread"},
    )
    assert renamed.status_code == 200
    assert renamed.json()["title"] == "Q4 Audit Thread"

    # User B cannot see, read, rename, or delete User A's conversation
    assert client.get("/api/v1/chat/conversations", headers=headers_b).json() == []
    assert client.get(f"/api/v1/chat/conversations/{convo_id}", headers=headers_b).status_code == 404
    assert (
        client.patch(
            f"/api/v1/chat/conversations/{convo_id}",
            headers=headers_b,
            json={"title": "Hacked"},
        ).status_code
        == 404
    )
    assert client.delete(f"/api/v1/chat/conversations/{convo_id}", headers=headers_b).status_code == 404

    # Owner deletes cleanly
    assert client.delete(f"/api/v1/chat/conversations/{convo_id}", headers=headers_a).status_code == 200
    assert client.get(f"/api/v1/chat/conversations/{convo_id}", headers=headers_a).status_code == 404


def test_citation_filtering_and_renumbering() -> None:
    """Only cited chunks should be stored as citations and labels must stay sequential."""
    doc_id = uuid.uuid4()
    chunks = [
        RetrievedChunk(
            chunk_id=uuid.uuid4(),
            document_id=doc_id,
            document_title="Q4 Report",
            filename="report.pdf",
            file_type="pdf",
            chunk_index=0,
            page_number=1,
            sheet_name=None,
            content="APAC grew fastest at 41% YoY.",
            similarity_score=0.91,
        ),
        RetrievedChunk(
            chunk_id=uuid.uuid4(),
            document_id=doc_id,
            document_title="Q4 Report",
            filename="report.pdf",
            file_type="pdf",
            chunk_index=1,
            page_number=2,
            sheet_name=None,
            content="Infrastructure uses pgvector.",
            similarity_score=0.57,
        ),
        RetrievedChunk(
            chunk_id=uuid.uuid4(),
            document_id=doc_id,
            document_title="Q4 Report",
            filename="report.pdf",
            file_type="pdf",
            chunk_index=2,
            page_number=3,
            sheet_name=None,
            content="R&D budget is 6.2M.",
            similarity_score=0.49,
        ),
    ]

    # 1. Single [S1] cited out of 3 -> drops uncited Page 2 & Page 3
    text1, cits1, grounded1 = _extract_cited_answer_and_citations(
        "APAC grew fastest at 41% YoY [S1].", chunks
    )
    assert grounded1 is True
    assert text1 == "APAC grew fastest at 41% YoY [S1]."
    assert len(cits1) == 1
    assert cits1[0]["citation_label"] == "S1"
    assert cits1[0]["page_number"] == 1

    # 2. Only [S3] cited -> renumbers cleanly to [S1] in both text and citation metadata
    text2, cits2, grounded2 = _extract_cited_answer_and_citations(
        "The total approved budget is $6.2M [S3].", chunks
    )
    assert grounded2 is True
    assert text2 == "The total approved budget is $6.2M [S1]."
    assert len(cits2) == 1
    assert cits2[0]["citation_label"] == "S1"
    assert cits2[0]["page_number"] == 3

    # 3. Grouped bracket [S1, S3] -> renumbers cleanly to [S1, S2]
    text3, cits3, grounded3 = _extract_cited_answer_and_citations(
        "Summary combines growth and budget [S1, S3].", chunks
    )
    assert grounded3 is True
    assert text3 == "Summary combines growth and budget [S1, S2]."
    assert [c["page_number"] for c in cits3] == [1, 3]
    assert [c["citation_label"] for c in cits3] == ["S1", "S2"]

    # 4. Out-of-context refusal with retrieved chunks -> marks ungrounded with empty citations
    _, cits4, grounded4 = _extract_cited_answer_and_citations(
        "I could not find this information in your selected documents.", chunks
    )
    assert grounded4 is False
    assert cits4 == []


def test_weak_noise_filtering_and_thinking_config() -> None:
    """Weak off-topic vector noise is rejected while doc intent and thinking config work."""
    doc_id = uuid.uuid4()
    weak_noise_chunk = AdvancedRetrievedChunk(
        chunk_id=uuid.uuid4(),
        document_id=doc_id,
        document_title="Sales",
        filename="sales.xlsx",
        file_type="xlsx",
        chunk_index=0,
        page_number=None,
        sheet_name="Targets",
        content="North region Q4 target is 4.2M",
        similarity_score=0.55,
        vector_score=0.55,
        keyword_score=0.0,
        rerank_score=0.35,
    )
    assert _has_relevant_chunks([weak_noise_chunk], "today weather") is False
    assert _has_relevant_chunks([weak_noise_chunk], "summarize my document") is True

    strong_chunk = AdvancedRetrievedChunk(
        chunk_id=uuid.uuid4(),
        document_id=doc_id,
        document_title="Sales",
        filename="sales.xlsx",
        file_type="xlsx",
        chunk_index=0,
        page_number=None,
        sheet_name="Targets",
        content="North region Q4 target is 4.2M",
        similarity_score=0.74,
        vector_score=0.74,
        keyword_score=0.42,
        rerank_score=0.74,
    )
    assert _has_relevant_chunks([strong_chunk], "what is the sales target for north?") is True

    cfg3 = build_fast_thinking_config("gemini-3.5-flash-lite")
    assert cfg3 is not None and cfg3.thinking_level is not None
    cfg25 = build_fast_thinking_config("gemini-2.5-flash")
    assert cfg25 is not None and cfg25.thinking_budget == 0


def test_casual_typo_detection_and_rewrite_guard() -> None:
    """Repeated-letter greeting typos skip RAG and standalone words do not falsely rewrite."""
    for greeting in ("heelo", "helloooo", "heelo bro", "hiiii", "hmmm", "okkk", "good", "fine"):
        assert _is_casual_chat_message(greeting) is True
    assert _is_casual_chat_message("summarize Q4 PDF") is False

    history = [("user", "What is Nexora RAG architecture?")]
    assert needs_query_rewrite("heelo", history) is False
    assert needs_query_rewrite("today weather", history) is False
    assert needs_query_rewrite("What about EMEA?", history) is True


def _parse_sse_events(body_text: str) -> list[dict]:
    events: list[dict] = []
    for block in body_text.strip().split("\n\n"):
        lines = [line[5:].strip() for line in block.splitlines() if line.startswith("data:")]
        if lines:
            events.append(json.loads("\n".join(lines)))
    return events


def test_chat_streaming_sse_general_and_grounded(chat_env) -> None:
    """Verify /ask/stream emits SSE meta, token deltas, final citations, and persists history."""
    client, fake_gen, fake_embedder = chat_env
    headers = _register_headers(client, "Stream User", "stream@nexora.ai")

    # 1. Pre-stream validation rejects blank/too-short question cleanly with HTTP 400
    bad = client.post(
        "/api/v1/chat/ask/stream",
        headers=headers,
        json={"question": " a "},
    )
    assert bad.status_code == 400

    missing_convo = client.post(
        "/api/v1/chat/ask/stream",
        headers=headers,
        json={"question": "Valid question?", "conversation_id": str(uuid.uuid4())},
    )
    assert missing_convo.status_code == 404

    # 2. General streaming chat emits meta + deltas + done with zero embedding calls
    res_gen = client.post(
        "/api/v1/chat/ask/stream",
        headers=headers,
        json={"question": "heelo"},
    )
    assert res_gen.status_code == 200
    assert "text/event-stream" in res_gen.headers["content-type"]
    events_gen = _parse_sse_events(res_gen.text)
    assert [e["type"] for e in events_gen] == ["meta", "delta", "delta", "done"]
    assert fake_embedder.query_calls == 0
    done_gen = events_gen[-1]["response"]
    assert done_gen["retrieval_mode"] == "general"
    assert done_gen["assistant_message"]["is_grounded"] is False
    convo_id = done_gen["conversation_id"]

    # 3. Document-grounded RAG streaming emits cited final message & saves to conversation
    up = client.post(
        "/api/v1/documents/upload",
        headers=headers,
        files={
            "file": (
                "q4_stream.docx",
                _make_docx("Q4 revenue reached 14.8M with 28% YoY growth."),
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )
    doc_id = up.json()["id"]
    assert client.post(f"/api/v1/rag/documents/{doc_id}/index", headers=headers).status_code == 200

    res_rag = client.post(
        "/api/v1/chat/ask/stream",
        headers=headers,
        json={"question": "What was the Q4 revenue growth?", "conversation_id": convo_id},
    )
    assert res_rag.status_code == 200
    events_rag = _parse_sse_events(res_rag.text)
    assert events_rag[0]["type"] == "meta"
    assert events_rag[-1]["type"] == "done"
    deltas = "".join(e["content"] for e in events_rag if e["type"] == "delta")
    assert "[S1]" in deltas
    done_rag = events_rag[-1]["response"]
    assert done_rag["retrieval_mode"] == "hybrid"
    assert done_rag["assistant_message"]["is_grounded"] is True
    assert done_rag["assistant_message"]["citations"][0]["filename"] == "q4_stream.docx"
    assert fake_gen.rag_calls >= 1

    # Verify streamed turns are persisted cleanly in DB history
    detail = client.get(f"/api/v1/chat/conversations/{convo_id}", headers=headers)
    assert detail.status_code == 200
    assert len(detail.json()["messages"]) == 4


def test_clock_queries_and_live_system_time_instruction() -> None:
    """Date/time casual questions skip RAG while doc-scoped date questions stay grounded."""
    for prompt in (
        "can you tell me today date",
        "what time is it?",
        "aaj tarikh kya hai",
        "tell me a joke",
    ):
        assert _is_casual_chat_message(prompt) is True

    for doc_prompt in (
        "What is the date of Q4 revenue report?",
        "Summarize annual policy targets",
    ):
        assert _is_casual_chat_message(doc_prompt) is False

    ist_prompt = build_general_system_instruction("Asia/Kolkata")
    assert "Current Local Date & Time (Asia/Kolkata):" in ist_prompt
    fallback_prompt = build_general_system_instruction("Invalid/Timezone")
    assert "Current Local Date & Time (" in fallback_prompt


def test_broad_everyday_chat_and_followup_continuity(chat_env) -> None:
    """Math, coding, email drafting, career tips, and General follow-ups must never be hijacked by docs."""
    for general_prompt in (
        "25 * 48",
        "what is python",
        "write a leave email to my manager",
        "how to create an html table",
        "career growth tips",
        "how to learn coding fast",
        "explain docker simply",
        "who is virat kohli",
    ):
        assert _is_casual_chat_message(general_prompt) is True

    # Real doc-explicit prompts stay routed to RAG
    assert _is_casual_chat_message("Explain the security handbook policy") is False
    assert _is_casual_chat_message("Write a summary about Q4 revenue") is False

    # Weak coding chunk noise from DB is rejected cleanly
    noise = AdvancedRetrievedChunk(
        chunk_id=uuid.uuid4(),
        document_id=uuid.uuid4(),
        document_title="Q4 Report",
        filename="report.pdf",
        file_type="pdf",
        chunk_index=0,
        page_number=1,
        sheet_name=None,
        content="We scaled fast this year.",
        similarity_score=0.526,
        vector_score=0.526,
        keyword_score=0.1548,
        rerank_score=0.5218,
    )
    assert _has_relevant_chunks([noise], "random unclassified question") is False

    client, _, fake_embedder = chat_env
    headers = _register_headers(client, "General Chat User", "genchat@nexora.ai")
    up = client.post(
        "/api/v1/documents/upload",
        headers=headers,
        files={
            "file": (
                "q4_financials.docx",
                _make_docx("Q4 revenue reached 14.8M with 28% YoY growth."),
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )
    doc_id = up.json()["id"]
    assert client.post(f"/api/v1/rag/documents/{doc_id}/index", headers=headers).status_code == 200

    # Normal prompt + short follow-up stay cleanly in General AI without calling embeddings
    t1 = client.post(
        "/api/v1/chat/ask",
        headers=headers,
        json={"question": "Write a leave email to my manager"},
    )
    assert t1.status_code == 200
    assert t1.json()["retrieval_mode"] == "general"
    convo_id = t1.json()["conversation_id"]

    t2 = client.post(
        "/api/v1/chat/ask",
        headers=headers,
        json={"question": "Make it shorter", "conversation_id": convo_id},
    )
    assert t2.status_code == 200
    assert t2.json()["retrieval_mode"] == "general"
    assert fake_embedder.query_calls == 0

    # New document-relevant topic right after General AI turns MUST switch cleanly back to RAG
    t3 = client.post(
        "/api/v1/chat/ask",
        headers=headers,
        json={"question": "What was the Q4 revenue growth?", "conversation_id": convo_id},
    )
    assert t3.status_code == 200
    assert t3.json()["retrieval_mode"] == "hybrid"
    assert t3.json()["assistant_message"]["is_grounded"] is True


def test_gemini_retry_and_fallback_on_transient_errors(monkeypatch) -> None:
    """503/high-demand errors switch to fallback models cleanly and hide raw SDK dicts."""
    calls: list[tuple[str, str, object | None]] = []

    class FakeChunk:
        def __init__(self, text: str) -> None:
            self.text = text

    class FakeResponse:
        def __init__(self, text: str) -> None:
            self.text = text

    class FakeModels:
        @property
        def mode(self) -> str:
            return current_mode["value"]

        def generate_content(self, *, model: str, contents: str, config=None):
            thinking_cfg = getattr(config, "thinking_config", None)
            calls.append(("sync", model, thinking_cfg))
            if self.mode == "fallback_sync" and model == "gemini-3.5-flash-lite":
                raise RuntimeError(
                    "503 UNAVAILABLE. {'error': {'code': 503, 'message': 'This model is currently experiencing high demand.'}}"
                )
            if self.mode in {"all_503", "mid_stream"}:
                raise RuntimeError(
                    "503 UNAVAILABLE. {'error': {'code': 503, 'message': 'high demand'}}"
                )
            if self.mode == "auth_fail":
                raise RuntimeError("401 UNAUTHENTICATED: API_KEY_INVALID")
            return FakeResponse("Subject: Leave Request\n\nDear Manager, please approve my leave.")

        def generate_content_stream(self, *, model: str, contents: str, config=None):
            thinking_cfg = getattr(config, "thinking_config", None)
            calls.append(("stream", model, thinking_cfg))
            if self.mode == "fallback_stream" and model == "gemini-3.5-flash-lite":
                raise RuntimeError(
                    "503 UNAVAILABLE. {'error': {'code': 503, 'message': 'high demand'}}"
                )
            if self.mode == "mid_stream":
                def _broken():
                    yield FakeChunk("Partial ")
                    raise ConnectionResetError("503 unavailable mid-stream")

                return iter(_broken())
            if self.mode == "all_503":
                raise RuntimeError(
                    "503 UNAVAILABLE. {'error': {'code': 503, 'message': 'high demand'}}"
                )
            if self.mode == "auth_fail":
                raise RuntimeError("401 UNAUTHENTICATED: API_KEY_INVALID")
            return iter([FakeChunk("Subject: "), FakeChunk("Leave Request")])

    class FakeClient:
        def __init__(self) -> None:
            self.models = FakeModels()

    current_mode = {"value": "fallback_sync"}
    monkeypatch.setattr(
        "app.rag.generator.get_genai_client",
        lambda _key: FakeClient(),
    )

    gen = GeminiAnswerGenerator(
        api_key="test-key",
        model_name="gemini-3.5-flash-lite",
        fallback_models=["gemini-3.1-flash-lite-preview", "gemini-3-flash-preview"],
        retry_delay_seconds=0.0,
    )

    # 1. Sync generation recovers via fallback model
    out = gen.generate_general_answer("write a leave email to my manager")
    assert "Leave Request" in out
    assert [c[1] for c in calls] == [
        "gemini-3.5-flash-lite",
        "gemini-3.1-flash-lite-preview",
    ]
    assert calls[0][2] is not None and calls[1][2] is not None

    # 2. Stream generation recovers via fallback before first token
    calls.clear()
    current_mode["value"] = "fallback_stream"
    streamed = "".join(gen.stream_general_answer("write a leave email to my manager"))
    assert streamed == "Subject: Leave Request"
    assert [c[1] for c in calls] == [
        "gemini-3.5-flash-lite",
        "gemini-3.1-flash-lite-preview",
    ]

    # 3. Mid-stream interruption fails cleanly without restarting/duplicating text
    calls.clear()
    current_mode["value"] = "mid_stream"
    with pytest.raises(AnswerGenerationError) as mid_exc:
        list(gen.stream_general_answer("write a leave email to my manager"))
    assert "high AI demand" in str(mid_exc.value)
    assert "{'error':" not in str(mid_exc.value)
    assert len(calls) == 1

    # 4. Total 503 failure tries fallbacks + 1 final primary retry and surfaces clean message
    calls.clear()
    current_mode["value"] = "all_503"
    with pytest.raises(AnswerGenerationError) as all_exc:
        list(gen.stream_general_answer("write a leave email to my manager"))
    assert "high AI demand" in str(all_exc.value)
    assert "{'error':" not in str(all_exc.value)
    assert [c[1] for c in calls] == [
        "gemini-3.5-flash-lite",
        "gemini-3.1-flash-lite-preview",
        "gemini-3-flash-preview",
        "gemini-3.5-flash-lite",
    ]

    # 5. Auth errors stop immediately without fallback waste
    calls.clear()
    current_mode["value"] = "auth_fail"
    with pytest.raises(AnswerGenerationError) as auth_exc:
        gen.generate_general_answer("hello")
    assert "authentication failed" in str(auth_exc.value).lower()
    assert len(calls) == 1


def test_stream_error_cleans_up_orphaned_user_turn_and_empty_convo(chat_env) -> None:
    """When SSE generation fails fatally in Phase 2, orphaned user messages/empty threads are rolled back."""
    client, fake_gen, _ = chat_env
    headers = _register_headers(client, "Cleanup User", "cleanup@nexora.ai")

    class FailingStreamGenerator:
        model_name = "gemini-3.5-flash-lite"

        def generate_answer(self, question: str, chunks, chat_history=()) -> str:
            raise AnswerGenerationError("LUNA is experiencing high AI demand right now. Please try again in a few seconds.")

        def generate_general_answer(self, question: str, chat_history=(), client_timezone=None) -> str:
            raise AnswerGenerationError("LUNA is experiencing high AI demand right now. Please try again in a few seconds.")

        def stream_general_answer(self, question: str, chat_history=(), client_timezone=None):
            raise AnswerGenerationError("LUNA is experiencing high AI demand right now. Please try again in a few seconds.")
            yield ""

    # 1. Failing new conversation leaves ZERO empty phantom threads in DB
    app.dependency_overrides[_optional_generator] = lambda: FailingStreamGenerator()
    res_new = client.post(
        "/api/v1/chat/ask/stream",
        headers=headers,
        json={"question": "write a leave email to my manager"},
    )
    assert res_new.status_code == 200
    events_new = _parse_sse_events(res_new.text)
    assert [e["type"] for e in events_new] == ["meta", "error"]
    assert "high AI demand" in events_new[-1]["detail"]
    convos_after_fail = client.get("/api/v1/chat/conversations", headers=headers)
    assert convos_after_fail.status_code == 200
    assert convos_after_fail.json() == []

    # 2. Successful turn creates thread; subsequent failing turn rolls back ONLY the failed user message
    app.dependency_overrides[_optional_generator] = lambda: fake_gen
    res_ok = client.post(
        "/api/v1/chat/ask/stream",
        headers=headers,
        json={"question": "hello luna"},
    )
    assert res_ok.status_code == 200
    convo_id = _parse_sse_events(res_ok.text)[-1]["response"]["conversation_id"]

    app.dependency_overrides[_optional_generator] = lambda: FailingStreamGenerator()
    res_fail_2 = client.post(
        "/api/v1/chat/ask/stream",
        headers=headers,
        json={"question": "write a leave email to my manager", "conversation_id": convo_id},
    )
    assert res_fail_2.status_code == 200
    assert _parse_sse_events(res_fail_2.text)[-1]["type"] == "error"

    detail = client.get(f"/api/v1/chat/conversations/{convo_id}", headers=headers)
    assert detail.status_code == 200
    msgs = detail.json()["messages"]
    assert len(msgs) == 2
    assert [m["role"] for m in msgs] == ["user", "assistant"]


def test_query_rewriter_survives_upstream_503(monkeypatch) -> None:
    """Query rewriter returns clean deterministic fallback if Gemini returns 503."""

    class BoomModels:
        def generate_content(self, **kwargs):
            raise RuntimeError("503 UNAVAILABLE")

    class BoomClient:
        models = BoomModels()

    monkeypatch.setattr("app.rag.advanced.get_genai_client", lambda _key: BoomClient())
    rewriter = GeminiQueryRewriter(api_key="dummy-key")
    rewritten = rewriter.rewrite(
        "What about EMEA?",
        [("user", "What was Q4 revenue in APAC?")],
    )
    assert "Q4 revenue" in rewritten
    assert "EMEA" in rewritten
