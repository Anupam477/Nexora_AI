"""Tests for Phase 8 AI Chat Q&A, citations, out-of-context guardrails, and history."""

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
from app.rag.embeddings import l2_normalize
from app.rag.retriever import RetrievedChunk
from app.services.chat_service import _extract_cited_answer_and_citations


class ChatTopicEmbedder:
    """Deterministic 768-dim topic embedder so revenue matches revenue and off-topic scores 0."""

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
        return self._encode(query)


class FakeAnswerGenerator:
    """Offline answer generator capturing chat_history and citing [S1]."""

    model_name = "gemini-2.5-flash-test"

    def __init__(self) -> None:
        self.last_history: list[tuple[str, str]] = []

    def generate_answer(self, question: str, chunks, chat_history=()) -> str:
        self.last_history = list(chat_history)
        top = chunks[0]
        return f"Based on {top.filename} (Page {top.page_number}), Q4 revenue grew 28% [S1]."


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

    fake_gen = FakeAnswerGenerator()
    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_session_factory] = lambda: TestingSessionLocal
    app.dependency_overrides[_optional_embedder] = lambda: ChatTopicEmbedder()
    app.dependency_overrides[_optional_generator] = lambda: fake_gen

    with TestClient(app) as client:
        yield client, fake_gen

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
    """Verify cited answer, conversation history continuity, and out-of-context guardrail."""
    client, fake_gen = chat_env
    headers = _register_headers(client, "Anupam", "anupam@nexora.ai")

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

    # 1. Grounded question
    ask1 = client.post(
        "/api/v1/chat/ask",
        headers=headers,
        json={"question": "What was the Q4 revenue growth?"},
    )
    assert ask1.status_code == 200
    data1 = ask1.json()
    convo_id = data1["conversation_id"]
    assert data1["assistant_message"]["is_grounded"] is True
    assert "[S1]" in data1["assistant_message"]["content"]
    assert data1["assistant_message"]["citations"][0]["filename"] == "q4_financials.docx"
    assert data1["assistant_message"]["citations"][0]["page_number"] == 1

    # 2. Follow-up passes prior turns in chat_history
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

    # 3. Out-of-context question falls below similarity threshold -> grounded guardrail
    ask_off = client.post(
        "/api/v1/chat/ask",
        headers=headers,
        json={
            "question": "Who won yesterday's cricket match?",
            "conversation_id": convo_id,
        },
    )
    assert ask_off.status_code == 200
    off_msg = ask_off.json()["assistant_message"]
    assert off_msg["is_grounded"] is False
    assert off_msg["citations"] == []
    assert off_msg["model_name"] == "rag-guardrail"


def test_conversation_management_and_user_isolation(chat_env) -> None:
    """Ensure users cannot access or mutate each other's conversations."""
    client, _ = chat_env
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
