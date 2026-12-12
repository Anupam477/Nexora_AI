"""Tests for Phase 9 Advanced RAG: Hybrid Search (RRF), Query Rewriting, Reranking, and Evaluation."""

from io import BytesIO
from pathlib import Path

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
from app.rag.advanced import GeminiQueryRewriter, needs_query_rewrite
from app.rag.embeddings import l2_normalize


class HybridTestEmbedder:
    """Assigns vectors by broad topic while ignoring exact invoice IDs to test keyword rescue."""

    @staticmethod
    def _encode(text: str) -> list[float]:
        vec = np.zeros(768, dtype=np.float64)
        lower = text.lower()
        if "revenue" in lower or "emea" in lower or "apac" in lower:
            vec[0] += 1.0
        if "compliance" in lower or "audit" in lower:
            vec[1] += 1.0
        if np.linalg.norm(vec) == 0.0:
            vec[2] = 1.0
        return l2_normalize(vec.tolist())

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return [self._encode(t) for t in texts]

    def embed_query(self, query: str) -> list[float]:
        return self._encode(query)


class SimpleChatGen:
    model_name = "gemini-2.5-flash-test"

    def generate_answer(self, question: str, chunks, chat_history=()) -> str:
        return f"Answer using {chunks[0].filename} [S1]."


@pytest.fixture
def adv_env(tmp_path: Path, monkeypatch):
    """Isolated SQLite DB + deterministic embedder/generator for Advanced RAG tests."""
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
    app.dependency_overrides[_optional_embedder] = lambda: HybridTestEmbedder()
    app.dependency_overrides[_optional_generator] = lambda: SimpleChatGen()

    with TestClient(app) as client:
        yield client

    app.dependency_overrides.clear()
    get_settings.cache_clear()
    Base.metadata.drop_all(bind=engine)


def _auth(client: TestClient, email: str) -> dict[str, str]:
    res = client.post(
        "/api/v1/auth/register",
        json={"full_name": "Tester", "email": email, "password": "Password123"},
    )
    assert res.status_code == 201
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def _docx_bytes(text: str) -> bytes:
    doc = DocxDocument()
    doc.add_paragraph(text)
    buf = BytesIO()
    doc.save(buf)
    return buf.getvalue()


def test_query_rewriter_handles_followups() -> None:
    """Short or ambiguous follow-ups trigger contextual query rewriting."""
    assert needs_query_rewrite("What about EMEA?", [("user", "Q4 revenue in APAC?")]) is True
    assert needs_query_rewrite("Explain our complete annual security audit policy", []) is False

    rewriter = GeminiQueryRewriter(api_key="")
    rewritten = rewriter.rewrite(
        "What about EMEA?",
        [("user", "What was Q4 revenue in APAC?"), ("assistant", "APAC was 4.2M.")],
    )
    assert "Q4 revenue" in rewritten
    assert "EMEA" in rewritten


def test_hybrid_search_reranking_chat_rewrite_and_evaluation(adv_env: TestClient) -> None:
    """Verify exact keyword rescue in hybrid search, chat rewrite, and IR evaluation metrics."""
    client = adv_env
    headers = _auth(client, "adv@nexora.ai")

    # Upload 2 documents: one with exact invoice ID INV-2026-884 (neutral vector), one with EMEA revenue
    up_inv = client.post(
        "/api/v1/documents/upload",
        headers=headers,
        files={
            "file": (
                "invoice_884.docx",
                _docx_bytes("Vendor settlement reference INV-2026-884 approved on Dec 5."),
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )
    inv_id = up_inv.json()["id"]

    up_rev = client.post(
        "/api/v1/documents/upload",
        headers=headers,
        files={
            "file": (
                "emea_growth.docx",
                _docx_bytes("Q4 revenue in EMEA grew 19% reaching 6.1M USD."),
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )
    rev_id = up_rev.json()["id"]

    assert client.post(f"/api/v1/rag/documents/{inv_id}/index", headers=headers).status_code == 200
    assert client.post(f"/api/v1/rag/documents/{rev_id}/index", headers=headers).status_code == 200

    # 1. Exact ID search: pure vector scores 0 on INV-2026-884, but Hybrid rescues it #1 via keyword+RRF!
    hybrid_res = client.post(
        "/api/v1/rag/search",
        headers=headers,
        json={
            "query": "INV-2026-884",
            "search_mode": "hybrid",
            "use_reranking": True,
            "top_k": 3,
        },
    )
    assert hybrid_res.status_code == 200
    payload = hybrid_res.json()
    assert payload["search_mode"] == "hybrid"
    assert payload["matches"][0]["document_id"] == inv_id
    assert payload["matches"][0]["keyword_score"] > 0.5

    # 2. Multi-turn Chat triggers query rewriting on short follow-up
    turn1 = client.post(
        "/api/v1/chat/ask",
        headers=headers,
        json={"question": "What was Q4 revenue performance?"},
    )
    assert turn1.status_code == 200
    convo_id = turn1.json()["conversation_id"]

    turn2 = client.post(
        "/api/v1/chat/ask",
        headers=headers,
        json={"question": "What about EMEA?", "conversation_id": convo_id},
    )
    assert turn2.status_code == 200
    t2_data = turn2.json()
    assert t2_data["retrieval_mode"] == "hybrid"
    assert t2_data["rewritten_query"] is not None
    assert "EMEA" in t2_data["rewritten_query"]

    # 3. Retrieval evaluation endpoint computes Hit Rate@K, Precision@K, MRR
    eval_res = client.post(
        "/api/v1/rag/evaluate",
        headers=headers,
        json={
            "search_mode": "hybrid",
            "use_reranking": True,
            "top_k": 3,
            "cases": [
                {"query": "INV-2026-884", "expected_document_id": inv_id},
                {"query": "Q4 revenue in EMEA", "expected_document_id": rev_id},
            ],
        },
    )
    assert eval_res.status_code == 200
    eval_data = eval_res.json()
    assert eval_data["total_cases"] == 2
    assert eval_data["hit_rate_at_k"] == 1.0
    assert eval_data["mrr"] == 1.0

    # 4. Auto-evaluation without explicit cases works cleanly on indexed docs
    auto_eval = client.post(
        "/api/v1/rag/evaluate",
        headers=headers,
        json={"search_mode": "hybrid", "top_k": 3},
    )
    assert auto_eval.status_code == 200
    assert auto_eval.json()["total_cases"] == 2
