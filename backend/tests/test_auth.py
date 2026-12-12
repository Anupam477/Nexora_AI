"""Authentication endpoint tests using an isolated in-memory SQLite database."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import Base, get_db
from app.main import app


@pytest.fixture
def auth_client():
    """Provide a TestClient backed by a fresh isolated SQLite test database."""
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
        yield client
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)


def test_register_first_user_is_admin_and_second_is_member(auth_client: TestClient) -> None:
    """First user gets admin role; subsequent signups default safely to member."""
    first = auth_client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Anupam Kumar",
            "email": "Anupam@Nexora.ai",
            "password": "Password123",
        },
    )
    assert first.status_code == 201
    first_data = first.json()
    assert first_data["user"]["email"] == "anupam@nexora.ai"
    assert first_data["user"]["role"] == "admin"
    assert "password_hash" not in first_data["user"]
    assert first_data["access_token"]

    second = auth_client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Team Member",
            "email": "member@nexora.ai",
            "password": "Password123",
        },
    )
    assert second.status_code == 201
    assert second.json()["user"]["role"] == "member"


def test_duplicate_email_and_weak_password_rejected(auth_client: TestClient) -> None:
    """Duplicate emails return 409 Conflict and weak passwords fail validation (422)."""
    weak = auth_client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Weak Pass",
            "email": "weak@nexora.ai",
            "password": "onlyletters",
        },
    )
    assert weak.status_code == 422

    first = auth_client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "First User",
            "email": "dup@nexora.ai",
            "password": "Password123",
        },
    )
    assert first.status_code == 201

    duplicate = auth_client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Second User",
            "email": "DUP@nexora.ai",
            "password": "Password123",
        },
    )
    assert duplicate.status_code == 409


def test_login_me_and_logout_lifecycle(auth_client: TestClient) -> None:
    """Verify full login, protected /me (cookie + bearer), wrong password, and logout."""
    unauth = auth_client.get("/api/v1/auth/me")
    assert unauth.status_code == 401

    auth_client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Anupam Kumar",
            "email": "login@nexora.ai",
            "password": "Password123",
        },
    )
    auth_client.post("/api/v1/auth/logout")
    assert auth_client.get("/api/v1/auth/me").status_code == 401

    bad_login = auth_client.post(
        "/api/v1/auth/login",
        json={"email": "login@nexora.ai", "password": "WrongPassword1"},
    )
    assert bad_login.status_code == 401

    good_login = auth_client.post(
        "/api/v1/auth/login",
        json={"email": "login@nexora.ai", "password": "Password123"},
    )
    assert good_login.status_code == 200
    token = good_login.json()["access_token"]

    # Cookie-based protected route access
    me_cookie = auth_client.get("/api/v1/auth/me")
    assert me_cookie.status_code == 200
    assert me_cookie.json()["email"] == "login@nexora.ai"

    # Logout clears cookie; Bearer header still accepted cleanly for API clients
    auth_client.post("/api/v1/auth/logout")
    assert auth_client.get("/api/v1/auth/me").status_code == 401

    me_bearer = auth_client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert me_bearer.status_code == 200
    assert me_bearer.json()["full_name"] == "Anupam Kumar"
