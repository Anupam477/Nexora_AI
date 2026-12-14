"""Phase 12 security, RBAC, upload hardening, and full-lifecycle functional tests."""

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
from app.core.config import Settings, get_settings
from app.core.database import Base, get_db, get_session_factory
from app.main import app
from app.rag.embeddings import l2_normalize


class SecTestEmbedder:
    @staticmethod
    def _encode(text: str) -> list[float]:
        vec = np.zeros(768, dtype=np.float64)
        lower = text.lower()
        if "iso" in lower or "compliance" in lower:
            vec[0] = 1.0
        else:
            vec[2] = 1.0
        return l2_normalize(vec.tolist())

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return [self._encode(t) for t in texts]

    def embed_query(self, query: str) -> list[float]:
        return self._encode(query)


class SecTestGenerator:
    model_name = "gemini-2.5-flash-test"

    def generate_answer(self, question: str, chunks, chat_history=()) -> str:
        return f"Verified from {chunks[0].filename} [S1]."


@pytest.fixture
def prod_env(tmp_path: Path, monkeypatch):
    """Isolated SQLite + temp upload dir fixture for Phase 12 security & functional tests."""
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    monkeypatch.setenv("UPLOAD_DIR", str(tmp_path))
    monkeypatch.setenv("MAX_UPLOAD_SIZE_MB", "1")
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
    app.dependency_overrides[_optional_embedder] = lambda: SecTestEmbedder()
    app.dependency_overrides[_optional_generator] = lambda: SecTestGenerator()

    with TestClient(app) as client:
        yield client, tmp_path

    app.dependency_overrides.clear()
    get_settings.cache_clear()
    Base.metadata.drop_all(bind=engine)


def _docx_bytes(text: str) -> bytes:
    doc = DocxDocument()
    doc.add_paragraph(text)
    buf = BytesIO()
    doc.save(buf)
    return buf.getvalue()


def test_security_and_timing_headers_present(prod_env) -> None:
    """Every API response must include hardening security headers and timing telemetry."""
    client, _ = prod_env
    res = client.get("/")
    assert res.status_code == 200
    assert res.headers.get("x-content-type-options") == "nosniff"
    assert res.headers.get("x-frame-options") == "DENY"
    assert res.headers.get("referrer-policy") == "strict-origin-when-cross-origin"
    assert "camera=()" in (res.headers.get("permissions-policy") or "")
    assert float(res.headers["x-response-time-ms"]) >= 0.0


def test_unauthenticated_endpoints_blocked(prod_env) -> None:
    """Protected routes must deny anonymous or forged JWT callers with 401."""
    client, _ = prod_env
    protected_gets = [
        "/api/v1/auth/me",
        "/api/v1/dashboard/summary",
        "/api/v1/documents",
        "/api/v1/chat/conversations",
        "/api/v1/analytics/overview",
        "/api/v1/admin/overview",
    ]
    for path in protected_gets:
        r = client.get(path)
        assert r.status_code == 401, f"Expected 401 on {path}, got {r.status_code}"

    forged = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer invalid.jwt.signature"},
    )
    assert forged.status_code == 401

    # Silent session endpoint returns 200 without 401 console errors on public routes
    anon_session = client.get("/api/v1/auth/session")
    assert anon_session.status_code == 200
    assert anon_session.json() == {"authenticated": False, "user": None}


def test_upload_security_path_traversal_spoof_and_size_limit(prod_env) -> None:
    """Reject spoofed/oversized files and keep sanitized uploads strictly inside upload dir."""
    client, upload_root = prod_env
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Security Tester",
            "email": "sec@nexora.ai",
            "password": "Password123",
        },
    )
    assert reg.status_code == 201
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    # 1) Path traversal filename must not escape upload_root
    docx_payload = _docx_bytes("Nexora internal security audit memo.")
    traversal_res = client.post(
        "/api/v1/documents/upload",
        headers=headers,
        files={
            "file": (
                "../../../../evil/secret-memo.docx",
                docx_payload,
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )
    assert traversal_res.status_code == 201
    stored_files = list(upload_root.rglob("*.docx"))
    assert len(stored_files) == 1
    assert stored_files[0].resolve().is_relative_to(upload_root.resolve())

    # 2) Spoofed .pdf magic header rejected
    spoof_res = client.post(
        "/api/v1/documents/upload",
        headers=headers,
        files={"file": ("malware.pdf", b"#!/bin/sh\nrm -rf /", "application/pdf")},
    )
    assert spoof_res.status_code == 400

    # 3) Oversized file (> 1 MB test limit) rejected with 413
    oversized_bytes = b"%PDF-1.4\n" + (b"A" * (1024 * 1024 + 64))
    big_res = client.post(
        "/api/v1/documents/upload",
        headers=headers,
        files={"file": ("huge.pdf", oversized_bytes, "application/pdf")},
    )
    assert big_res.status_code == 413


def test_production_jwt_secret_guard() -> None:
    """Production mode must refuse weak/default JWT secrets."""
    insecure = Settings(
        ENVIRONMENT="production",
        JWT_SECRET_KEY="replace_with_a_strong_random_secret_at_least_32_chars",
    )
    with pytest.raises(RuntimeError):
        insecure.validate_runtime_security()

    no_smtp = Settings(
        ENVIRONMENT="production",
        JWT_SECRET_KEY="nX9#kP2!vL7@qW4$mZ8^rT5&bY1*cF6(jH3)",
        AUTH_COOKIE_SECURE=True,
        CORS_ORIGINS="https://app.nexora-ai.example",
    )
    assert any("SMTP_HOST" in w for w in no_smtp.validate_runtime_security())

    secure = Settings(
        ENVIRONMENT="production",
        JWT_SECRET_KEY="nX9#kP2!vL7@qW4$mZ8^rT5&bY1*cF6(jH3)",
        AUTH_COOKIE_SECURE=True,
        CORS_ORIGINS="https://app.nexora-ai.example",
        SMTP_HOST="smtp.nexora-ai.example",
    )
    assert secure.validate_runtime_security() == []


def test_full_e2e_functional_and_rbac_lifecycle(prod_env) -> None:
    """End-to-end API flow: register, RBAC check, upload, index, ask, isolate, logout."""
    client, _ = prod_env

    u1 = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Anupam Admin",
            "email": "anupam@nexora.ai",
            "password": "Password123",
        },
    ).json()
    h1 = {"Authorization": f"Bearer {u1['access_token']}"}
    assert u1["user"]["role"] == "admin"
    sess_ok = client.get("/api/v1/auth/session", headers=h1)
    assert sess_ok.status_code == 200 and sess_ok.json()["authenticated"] is True

    u2 = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Riya Member",
            "email": "riya@nexora.ai",
            "password": "Password123",
        },
    ).json()
    h2 = {"Authorization": f"Bearer {u2['access_token']}"}
    assert u2["user"]["role"] == "member"

    # Member cannot access Admin Panel
    assert client.get("/api/v1/admin/overview", headers=h2).status_code == 403

    # Upload + extract + index document as User 1
    up = client.post(
        "/api/v1/documents/upload",
        headers=h1,
        files={
            "file": (
                "compliance.docx",
                _docx_bytes("Nexora compliance framework follows ISO 27001 controls."),
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )
    assert up.status_code == 201
    doc_id = up.json()["id"]

    idx = client.post(f"/api/v1/rag/documents/{doc_id}/index", headers=h1)
    assert idx.status_code == 200
    assert idx.json()["indexed_chunks"] >= 1

    # Ask grounded question as User 1
    ask = client.post(
        "/api/v1/chat/ask",
        headers=h1,
        json={"question": "What ISO compliance does Nexora follow?"},
    )
    assert ask.status_code == 200
    chat_data = ask.json()
    convo_id = chat_data["conversation_id"]
    assert chat_data["assistant_message"]["is_grounded"] is True
    assert len(chat_data["assistant_message"]["citations"]) >= 1

    # Cross-user isolation: User 2 cannot access User 1's doc or chat conversation
    assert client.get(f"/api/v1/documents/{doc_id}", headers=h2).status_code == 403
    assert client.delete(f"/api/v1/documents/{doc_id}", headers=h2).status_code == 403
    assert client.get(f"/api/v1/chat/conversations/{convo_id}", headers=h2).status_code == 404

    # Logout must expire session cookie cleanly
    logout_res = client.post("/api/v1/auth/logout")
    assert logout_res.status_code == 200
    assert "nexora_access_token=\"\"" in (logout_res.headers.get("set-cookie") or "") or "Max-Age=0" in (logout_res.headers.get("set-cookie") or "")
