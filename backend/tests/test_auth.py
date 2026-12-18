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


def test_passwordless_otp_signup_and_login_lifecycle(auth_client: TestClient) -> None:
    """Full passwordless OTP signup, replay rejection, logout, and passwordless OTP login."""
    req_signup = auth_client.post(
        "/api/v1/auth/otp/request",
        json={
            "purpose": "signup",
            "full_name": "Anupam OTP",
            "email": "OTPUser@Nexora.ai",
        },
    )
    assert req_signup.status_code == 200
    signup_meta = req_signup.json()
    assert signup_meta["delivery_mode"] == "dev_preview"
    otp_code = signup_meta["dev_preview_otp"]
    assert len(otp_code) == 6 and otp_code.isdigit()

    # Verify completes registration, marks first user admin, and sets HttpOnly session
    verify_signup = auth_client.post(
        "/api/v1/auth/otp/verify",
        json={
            "purpose": "signup",
            "email": "otpuser@nexora.ai",
            "otp": otp_code,
        },
    )
    assert verify_signup.status_code == 201
    user_payload = verify_signup.json()["user"]
    assert user_payload["email"] == "otpuser@nexora.ai"
    assert user_payload["role"] == "admin"
    assert user_payload["email_verified"] is True

    # Replay attempt with already consumed OTP must fail
    replay = auth_client.post(
        "/api/v1/auth/otp/verify",
        json={
            "purpose": "signup",
            "email": "otpuser@nexora.ai",
            "otp": otp_code,
        },
    )
    assert replay.status_code == 400

    # Logout, then sign back in via passwordless Email OTP
    auth_client.post("/api/v1/auth/logout")
    assert auth_client.get("/api/v1/auth/me").status_code == 401

    req_login = auth_client.post(
        "/api/v1/auth/otp/request",
        json={"purpose": "login", "email": "otpuser@nexora.ai"},
    )
    assert req_login.status_code == 200
    login_otp = req_login.json()["dev_preview_otp"]

    verify_login = auth_client.post(
        "/api/v1/auth/otp/verify",
        json={
            "purpose": "login",
            "email": "otpuser@nexora.ai",
            "otp": login_otp,
        },
    )
    assert verify_login.status_code == 200
    assert auth_client.get("/api/v1/auth/me").status_code == 200


def test_otp_security_lockout_expiry_and_rate_limiting(
    auth_client: TestClient,
    monkeypatch,
) -> None:
    """Enforce brute-force attempt lockouts, OTP expiration, cooldowns, and rate limits."""
    from datetime import datetime, timedelta, timezone
    from sqlalchemy import select
    from app.core.config import get_settings
    from app.models.otp import EmailOtpChallenge

    # Unregistered email login OTP returns 404
    missing = auth_client.post(
        "/api/v1/auth/otp/request",
        json={"purpose": "login", "email": "nobody@nexora.ai"},
    )
    assert missing.status_code == 404

    # Request signup OTP
    r1 = auth_client.post(
        "/api/v1/auth/otp/request",
        json={"purpose": "signup", "full_name": "Sec User", "email": "sec@nexora.ai"},
    )
    assert r1.status_code == 200
    first_code = r1.json()["dev_preview_otp"]

    # Immediate resend before 30s cooldown triggers 429 + Retry-After header
    r_cooldown = auth_client.post(
        "/api/v1/auth/otp/request",
        json={"purpose": "signup", "full_name": "Sec User", "email": "sec@nexora.ai"},
    )
    assert r_cooldown.status_code == 429
    assert int(r_cooldown.headers["retry-after"]) >= 1

    # Exceed max attempts (5 wrong tries locks the challenge cleanly)
    for _ in range(4):
        bad = auth_client.post(
            "/api/v1/auth/otp/verify",
            json={"purpose": "signup", "email": "sec@nexora.ai", "otp": "000000" if first_code != "000000" else "999999"},
        )
        assert bad.status_code == 401
    fifth_bad = auth_client.post(
        "/api/v1/auth/otp/verify",
        json={"purpose": "signup", "email": "sec@nexora.ai", "otp": "000000" if first_code != "000000" else "999999"},
    )
    assert fifth_bad.status_code == 429

    # Even submitting the original right code after lockout fails
    after_lock = auth_client.post(
        "/api/v1/auth/otp/verify",
        json={"purpose": "signup", "email": "sec@nexora.ai", "otp": first_code},
    )
    assert after_lock.status_code == 400

    # Test expiration enforcement using zero-cooldown window override
    monkeypatch.setenv("OTP_RESEND_COOLDOWN_SECONDS", "0")
    monkeypatch.setenv("OTP_MAX_REQUESTS_PER_WINDOW", "3")
    get_settings.cache_clear()
    try:
        override_db = next(auth_client.app.dependency_overrides[__import__("app.core.database").core.database.get_db]())
        r2 = auth_client.post(
            "/api/v1/auth/otp/request",
            json={"purpose": "signup", "full_name": "Sec User", "email": "exp@nexora.ai"},
        )
        assert r2.status_code == 200
        exp_code = r2.json()["dev_preview_otp"]

        # Backdate expires_at in DB to simulate expiry
        row = override_db.execute(
            select(EmailOtpChallenge).where(EmailOtpChallenge.email == "exp@nexora.ai")
        ).scalar_one()
        row.expires_at = datetime.now(timezone.utc) - timedelta(seconds=5)
        override_db.commit()
        override_db.close()

        expired_res = auth_client.post(
            "/api/v1/auth/otp/verify",
            json={"purpose": "signup", "email": "exp@nexora.ai", "otp": exp_code},
        )
        assert expired_res.status_code == 400
    finally:
        get_settings.cache_clear()


def test_cloud_config_normalization_and_https_otp_email(monkeypatch) -> None:
    """Verify Neon URL normalization, CORS slash stripping, and Brevo/Resend HTTPS OTP delivery."""
    from app.core.config import get_settings
    from app.services.email_service import deliver_otp_email

    monkeypatch.setenv("DATABASE_URL", "postgres://user:pass@ep-cool.neon.tech/neondb?sslmode=require")
    monkeypatch.setenv("CORS_ORIGINS", "https://nexora.vercel.app/, http://localhost:3000/")
    monkeypatch.setenv("AUTH_COOKIE_SAMESITE", "none")
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("JWT_SECRET_KEY", "x" * 40)
    monkeypatch.setenv("BREVO_API_KEY", "xkeysib-test-key")
    monkeypatch.setenv("SMTP_FROM_EMAIL", "verified@gmail.com")
    get_settings.cache_clear()

    try:
        settings = get_settings()
        assert settings.normalized_database_url.startswith("postgresql+psycopg://user:pass@ep-cool.neon.tech")
        assert settings.cors_origin_list == ["https://nexora.vercel.app", "http://localhost:3000"]
        assert settings.cookie_samesite_value == "none"
        assert settings.email_delivery_configured is True

        captured: list[tuple[str, dict]] = []

        class FakeResp:
            def raise_for_status(self) -> None:
                return None

        def fake_post(url: str, **kwargs):
            captured.append((url, kwargs))
            return FakeResp()

        monkeypatch.setattr("app.services.email_service.httpx.post", fake_post)
        mode, preview = deliver_otp_email(
            recipient_email="visitor@example.com",
            recipient_name="Visitor",
            otp_code="123456",
            purpose="signup",
            expire_seconds=300,
        )
        assert mode == "smtp"
        assert preview is None
        assert captured[0][0] == "https://api.brevo.com/v3/smtp/email"
        assert captured[0][1]["headers"]["api-key"] == "xkeysib-test-key"
    finally:
        get_settings.cache_clear()


def test_configured_admin_emails_lock_first_user_and_promote_owner(
    auth_client: TestClient,
    monkeypatch,
) -> None:
    """When ADMIN_EMAILS is set, strangers stay member even if first, and owner auto-promotes."""
    from app.core.config import get_settings

    monkeypatch.setenv("ADMIN_EMAILS", "owner@nexora.ai")
    get_settings.cache_clear()
    try:
        # Stranger signs up first on fresh DB -> stays member (NOT admin!)
        stranger = auth_client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "First Stranger",
                "email": "stranger@nexora.ai",
                "password": "Password123",
            },
        )
        assert stranger.status_code == 201
        assert stranger.json()["user"]["role"] == "member"

        # Owner signs up later -> receives admin automatically
        owner = auth_client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Workspace Owner",
                "email": "owner@nexora.ai",
                "password": "Password123",
            },
        )
        assert owner.status_code == 201
        assert owner.json()["user"]["role"] == "admin"

        # Another pre-existing member promoted via ADMIN_EMAILS + login
        late_owner = auth_client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Co-Owner",
                "email": "coowner@nexora.ai",
                "password": "Password123",
            },
        )
        assert late_owner.status_code == 201
        assert late_owner.json()["user"]["role"] == "member"

        monkeypatch.setenv("ADMIN_EMAILS", "owner@nexora.ai, coowner@nexora.ai")
        get_settings.cache_clear()

        login_res = auth_client.post(
            "/api/v1/auth/login",
            json={"email": "coowner@nexora.ai", "password": "Password123"},
        )
        assert login_res.status_code == 200
        assert login_res.json()["user"]["role"] == "admin"
    finally:
        get_settings.cache_clear()
