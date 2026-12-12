"""Unit and API tests for Phase 7 RAG cleaning, chunking, embeddings, and vector search."""

from dataclasses import dataclass
from io import BytesIO
from pathlib import Path

import numpy as np
import pytest
from docx import Document as DocxDocument
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import get_settings
from app.core.database import Base, get_db, get_session_factory
from app.main import app
from app.rag.chunker import chunk_document_pages
from app.rag.cleaner import clean_extracted_text
from app.rag.embeddings import l2_normalize
from app.api.v1.rag import _optional_embedder


class DeterministicTopicEmbedder:
    """Deterministic 768-dim topic embedder for offline RAG similarity verification."""

    @staticmethod
    def _encode(text: str) -> list[float]:
        vec = np.zeros(768, dtype=np.float64)
        lower = text.lower()
        # Assign distinct orthogonal dimensions for recognizable concepts
        if "revenue" in lower or "profit" in lower or "quarter" in lower:
            vec[0] += 1.0
        if "leave" in lower or "vacation" in lower or "holiday" in lower:
            vec[1] += 1.0
        if "password" in lower or "encryption" in lower or "security" in lower:
            vec[2] += 1.0
        if np.linalg.norm(vec) == 0.0:
            vec[3] = 1.0
        return l2_normalize(vec.tolist())

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return [self._encode(t) for t in texts]

    def embed_query(self, query: str) -> list[float]:
        return self._encode(query)


@dataclass
class DummyPage:
    page_number: int
    content: str
    sheet_name: str | None = None


def test_clean_and_chunk_preserves_metadata() -> None:
    """Cleaner repairs hyphen breaks and chunker preserves page/sheet metadata."""
    dirty = "Enter-\nprise   knowledge\x00\n\n\n\nSecond paragraph."
    cleaned = clean_extracted_text(dirty)
    assert cleaned == "Enterprise knowledge\n\nSecond paragraph."

    long_text = " ".join([f"Sentence {i} discusses revenue." for i in range(60)])
    chunks = chunk_document_pages(
        pages=[DummyPage(page_number=4, content=long_text, sheet_name="Q4_Data")],
        chunk_size=250,
        chunk_overlap=40,
    )
    assert len(chunks) >= 2
    assert all(chunk.page_number == 4 for chunk in chunks)
    assert all(chunk.sheet_name == "Q4_Data" for chunk in chunks)
    assert [c.chunk_index for c in chunks] == list(range(len(chunks)))


def test_l2_normalize_produces_unit_norm() -> None:
    """L2 normalization scales vectors cleanly to norm 1.0."""
    normed = l2_normalize([3.0, 4.0, 0.0])
    assert pytest.approx(np.linalg.norm(normed), rel=1e-6) == 1.0


@pytest.fixture
def rag_env(tmp_path: Path, monkeypatch):
    """Isolated SQLite + temp upload directory + deterministic embedder override."""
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

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_session_factory] = lambda: TestingSessionLocal

    with TestClient(app) as client:
        yield client

    app.dependency_overrides.clear()
    get_settings.cache_clear()
    Base.metadata.drop_all(bind=engine)


def _make_docx_bytes(paragraphs: list[str]) -> bytes:
    doc = DocxDocument()
    for p in paragraphs:
        doc.add_paragraph(p)
    buf = BytesIO()
    doc.save(buf)
    return buf.getvalue()


def _auth_headers(client: TestClient, name: str, email: str) -> dict[str, str]:
    res = client.post(
        "/api/v1/auth/register",
        json={"full_name": name, "email": email, "password": "Password123"},
    )
    assert res.status_code == 201
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_rag_needs_key_then_index_and_permission_filtered_search(rag_env: TestClient) -> None:
    """Verify needs_key fallback, chunk indexing, similarity ranking, and user isolation."""
    client = rag_env
    headers_a = _auth_headers(client, "Owner A", "ownera@nexora.ai")
    headers_b = _auth_headers(client, "User B", "userb@nexora.ai")

    # 1. Upload without GEMINI_API_KEY -> extraction ready, rag_status = needs_key
    up_finance = client.post(
        "/api/v1/documents/upload",
        headers=headers_a,
        files={
            "file": (
                "finance.docx",
                _make_docx_bytes(["Q4 net revenue grew by 28% across enterprise accounts."]),
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )
    assert up_finance.status_code == 201
    finance_id = up_finance.json()["id"]

    doc_state = client.get(f"/api/v1/documents/{finance_id}", headers=headers_a).json()
    assert doc_state["status"] == "ready"
    assert doc_state["rag_status"] == "needs_key"

    # Upload second doc about HR leave for ranking comparison
    up_hr = client.post(
        "/api/v1/documents/upload",
        headers=headers_a,
        files={
            "file": (
                "hr.docx",
                _make_docx_bytes(["Employees receive 20 paid vacation and holiday leave days."]),
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )
    hr_id = up_hr.json()["id"]

    # 2. Override embedder with deterministic topic embedder and index both docs
    app.dependency_overrides[_optional_embedder] = lambda: DeterministicTopicEmbedder()

    idx1 = client.post(f"/api/v1/rag/documents/{finance_id}/index", headers=headers_a)
    assert idx1.status_code == 200
    assert idx1.json()["rag_status"] == "indexed"
    assert idx1.json()["indexed_chunks"] >= 1

    idx2 = client.post(f"/api/v1/rag/documents/{hr_id}/index", headers=headers_a)
    assert idx2.status_code == 200
    assert idx2.json()["rag_status"] == "indexed"

    # 3. Search as Owner A for revenue -> finance doc must rank #1 with score ~1.0
    search_a = client.post(
        "/api/v1/rag/search",
        headers=headers_a,
        json={"query": "What was Q4 revenue?", "top_k": 3},
    )
    assert search_a.status_code == 200
    matches_a = search_a.json()["matches"]
    assert len(matches_a) == 2
    assert matches_a[0]["document_id"] == finance_id
    assert matches_a[0]["similarity_score"] >= 0.99

    # 4. User B has NO access -> search must return 0 matches (strict isolation!)
    search_b_empty = client.post(
        "/api/v1/rag/search",
        headers=headers_b,
        json={"query": "What was Q4 revenue?", "top_k": 3},
    )
    assert search_b_empty.status_code == 200
    assert search_b_empty.json()["total_matches"] == 0

    # 5. Owner A shares ONLY finance.docx with User B -> User B retrieves only finance chunk
    share = client.post(
        f"/api/v1/documents/{finance_id}/permissions",
        headers=headers_a,
        json={"email": "userb@nexora.ai", "access_level": "viewer"},
    )
    assert share.status_code == 201

    search_b_shared = client.post(
        "/api/v1/rag/search",
        headers=headers_b,
        json={"query": "revenue and holiday", "top_k": 5},
    )
    assert search_b_shared.status_code == 200
    matches_b = search_b_shared.json()["matches"]
    assert len(matches_b) == 1
    assert matches_b[0]["document_id"] == finance_id
