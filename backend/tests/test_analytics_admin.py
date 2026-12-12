"""Tests for Phase 10 Analytics isolation/metrics, Admin RBAC, and profile updates."""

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
from app.rag.embeddings import l2_normalize


class AnalyticsTestEmbedder:
    @staticmethod
    def _encode(text: str) -> list[float]:
        vec = np.zeros(768, dtype=np.float64)
        lower = text.lower()
        if "budget" in lower or "finance" in lower:
            vec[0] = 1.0
        elif "sports" in lower:
            vec[4] = 1.0
        else:
            vec[1] = 1.0
        return l2_normalize(vec.tolist())

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return [self._encode(t) for t in texts]

    def embed_query(self, query: str) -> list[float]:
        return self._encode(query)


class AnalyticsChatGen:
    model_name = "gemini-2.5-flash-test"

    def generate_answer(self, question: str, chunks, chat_history=()) -> str:
        return f"Grounded in {chunks[0].filename} [S1]."


@pytest.fixture
def phase10_env(tmp_path: Path, monkeypatch):
    """Isolated SQLite DB + deterministic embedder/generator for Analytics & Admin tests."""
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
    app.dependency_overrides[_optional_embedder] = lambda: AnalyticsTestEmbedder()
    app.dependency_overrides[_optional_generator] = lambda: AnalyticsChatGen()

    with TestClient(app) as client:
        yield client

    app.dependency_overrides.clear()
    get_settings.cache_clear()
    Base.metadata.drop_all(bind=engine)


def _register(client: TestClient, name: str, email: str) -> tuple[dict[str, str], dict]:
    res = client.post(
        "/api/v1/auth/register",
        json={"full_name": name, "email": email, "password": "Password123"},
    )
    assert res.status_code == 201
    data = res.json()
    return {"Authorization": f"Bearer {data['access_token']}"}, data["user"]


def _docx_bytes(text: str) -> bytes:
    doc = DocxDocument()
    doc.add_paragraph(text)
    buf = BytesIO()
    doc.save(buf)
    return buf.getvalue()


def test_analytics_metrics_and_user_isolation(phase10_env: TestClient) -> None:
    """Verify real query/citation/latency metrics and strict cross-user isolation."""
    client = phase10_env
    admin_headers, _ = _register(client, "Admin User", "admin@nexora.ai")
    member_headers, _ = _register(client, "Member User", "member@nexora.ai")

    # Admin uploads & indexes a finance doc and asks 1 grounded + 1 out-of-context question
    up = client.post(
        "/api/v1/documents/upload",
        headers=admin_headers,
        files={
            "file": (
                "budget_2026.docx",
                _docx_bytes("Annual finance budget allocation for R&D is 5.4M."),
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )
    doc_id = up.json()["id"]
    assert client.post(f"/api/v1/rag/documents/{doc_id}/index", headers=admin_headers).status_code == 200

    assert (
        client.post(
            "/api/v1/chat/ask",
            headers=admin_headers,
            json={"question": "What is the finance budget allocation?"},
        ).status_code
        == 200
    )
    assert (
        client.post(
            "/api/v1/chat/ask",
            headers=admin_headers,
            json={"question": "Tell me sports scores"},
        ).status_code
        == 200
    )

    admin_analytics = client.get("/api/v1/analytics/overview?days=7", headers=admin_headers)
    assert admin_analytics.status_code == 200
    a_data = admin_analytics.json()
    assert a_data["total_queries"] == 2
    assert a_data["grounded_queries"] == 1
    assert a_data["out_of_context_queries"] == 1
    assert a_data["grounding_rate_pct"] == 50.0
    assert a_data["indexed_documents"] == 1
    assert len(a_data["daily_usage"]) == 7
    assert a_data["top_cited_documents"][0]["filename"] == "budget_2026.docx"
    assert a_data["top_cited_documents"][0]["citation_count"] == 1

    # Member must see zero queries and zero docs (strict isolation)
    member_analytics = client.get("/api/v1/analytics/overview", headers=member_headers)
    assert member_analytics.status_code == 200
    assert member_analytics.json()["total_queries"] == 0
    assert member_analytics.json()["accessible_documents"] == 0


def test_admin_rbac_user_management_permissions_and_profile(phase10_env: TestClient) -> None:
    """Enforce Admin-only endpoints, self-lockout guard, permission auditing, and profile update."""
    client = phase10_env
    admin_headers, admin_user = _register(client, "Admin User", "admin@nexora.ai")
    member_headers, member_user = _register(client, "Member User", "member@nexora.ai")

    # Member blocked from Admin endpoints (403 Forbidden)
    assert client.get("/api/v1/admin/overview", headers=member_headers).status_code == 403
    assert client.get("/api/v1/admin/users", headers=member_headers).status_code == 403
    assert client.get("/api/v1/admin/documents", headers=member_headers).status_code == 403

    # Admin self-lockout prevention
    assert (
        client.patch(
            f"/api/v1/admin/users/{admin_user['id']}/role",
            headers=admin_headers,
            json={"role": "member"},
        ).status_code
        == 400
    )
    assert (
        client.patch(
            f"/api/v1/admin/users/{admin_user['id']}/status",
            headers=admin_headers,
            json={"is_active": False},
        ).status_code
        == 400
    )

    # Admin updates Member role -> member -> admin -> member
    role_res = client.patch(
        f"/api/v1/admin/users/{member_user['id']}/role",
        headers=admin_headers,
        json={"role": "admin"},
    )
    assert role_res.status_code == 200
    assert role_res.json()["role"] == "admin"

    # Admin uploads a doc and grants permission to Member via Admin Panel API
    up = client.post(
        "/api/v1/documents/upload",
        headers=admin_headers,
        files={
            "file": (
                "ops.docx",
                _docx_bytes("Operations checklist"),
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )
    doc_id = up.json()["id"]

    grant = client.post(
        f"/api/v1/admin/documents/{doc_id}/permissions",
        headers=admin_headers,
        json={"email": "member@nexora.ai", "access_level": "editor"},
    )
    assert grant.status_code == 201
    perm_id = grant.json()["permission_id"]

    perms = client.get("/api/v1/admin/permissions", headers=admin_headers).json()
    assert len(perms) == 1
    assert perms[0]["shared_with_email"] == "member@nexora.ai"

    assert (
        client.delete(
            f"/api/v1/admin/permissions/{perm_id}",
            headers=admin_headers,
        ).status_code
        == 200
    )

    # Admin deactivates Member -> Member login blocked (403)
    deact = client.patch(
        f"/api/v1/admin/users/{member_user['id']}/status",
        headers=admin_headers,
        json={"is_active": False},
    )
    assert deact.status_code == 200
    assert deact.json()["is_active"] is False
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": "member@nexora.ai", "password": "Password123"},
        ).status_code
        == 403
    )

    # Profile display name update works cleanly
    prof = client.patch(
        "/api/v1/auth/me",
        headers=admin_headers,
        json={"full_name": "Anupam Admin"},
    )
    assert prof.status_code == 200
    assert prof.json()["full_name"] == "Anupam Admin"
