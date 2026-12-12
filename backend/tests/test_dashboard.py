"""Dashboard API tests verifying stats aggregation, recent activity, and user isolation."""

import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import Base, get_db
from app.main import app
from app.models.document import Document, DocumentPermission


@pytest.fixture
def dashboard_env():
    """Provide an isolated SQLite DB session factory and TestClient."""
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as client:
        yield client, TestingSessionLocal
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)


def test_dashboard_requires_authentication(dashboard_env) -> None:
    """Unauthenticated requests to /dashboard/summary must return 401."""
    client, _ = dashboard_env
    response = client.get("/api/v1/dashboard/summary")
    assert response.status_code == 401


def test_dashboard_initial_state_and_activity_log(dashboard_env) -> None:
    """Newly registered user sees zero documents and real account_created activity."""
    client, _ = dashboard_env

    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Anupam Kumar",
            "email": "anupam@nexora.ai",
            "password": "Password123",
        },
    )
    assert reg.status_code == 201

    summary = client.get("/api/v1/dashboard/summary")
    assert summary.status_code == 200
    payload = summary.json()

    assert payload["user_name"] == "Anupam Kumar"
    assert payload["stats"]["total_documents"] == 0
    assert payload["stats"]["total_size_bytes"] == 0
    assert payload["recent_documents"] == []
    assert len(payload["recent_activity"]) == 1
    assert payload["recent_activity"][0]["action"] == "account_created"


def test_dashboard_user_isolation_and_shared_permissions(dashboard_env) -> None:
    """Users only see documents they own or were explicitly granted access to."""
    client, SessionFactory = dashboard_env

    user_a = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Owner A",
            "email": "ownera@nexora.ai",
            "password": "Password123",
        },
    ).json()
    user_b = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Member B",
            "email": "memberb@nexora.ai",
            "password": "Password123",
        },
    ).json()

    owner_a_id = uuid.UUID(user_a["user"]["id"])
    member_b_id = uuid.UUID(user_b["user"]["id"])

    with SessionFactory() as db:
        doc_private = Document(
            owner_id=owner_a_id,
            title="Private Finance",
            filename="finance.pdf",
            file_type="pdf",
            file_size=1024,
            storage_path="/uploads/finance.pdf",
            status="ready",
        )
        doc_shared = Document(
            owner_id=owner_a_id,
            title="Shared Roadmap",
            filename="roadmap.xlsx",
            file_type="xlsx",
            file_size=2048,
            storage_path="/uploads/roadmap.xlsx",
            status="processing",
        )
        doc_b = Document(
            owner_id=member_b_id,
            title="Member Policy",
            filename="policy.docx",
            file_type="docx",
            file_size=512,
            storage_path="/uploads/policy.docx",
            status="failed",
        )
        db.add_all([doc_private, doc_shared, doc_b])
        db.flush()

        db.add(
            DocumentPermission(
                document_id=doc_shared.id,
                user_id=member_b_id,
                access_level="viewer",
                granted_by=owner_a_id,
            )
        )
        db.commit()

    # Check Dashboard as Member B (via Bearer token)
    res_b = client.get(
        "/api/v1/dashboard/summary",
        headers={"Authorization": f"Bearer {user_b['access_token']}"},
    )
    assert res_b.status_code == 200
    data_b = res_b.json()

    assert data_b["stats"]["total_documents"] == 2
    assert data_b["stats"]["owned_documents"] == 1
    assert data_b["stats"]["shared_with_me"] == 1
    assert data_b["stats"]["processing_count"] == 1
    assert data_b["stats"]["failed_count"] == 1
    assert data_b["stats"]["ready_count"] == 0
    assert data_b["stats"]["total_size_bytes"] == 2560
    assert data_b["stats"]["by_type"] == {"pdf": 0, "docx": 1, "xlsx": 1}

    titles_b = {d["title"] for d in data_b["recent_documents"]}
    assert titles_b == {"Shared Roadmap", "Member Policy"}
    assert "Private Finance" not in titles_b
