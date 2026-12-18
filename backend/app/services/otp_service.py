"""Enterprise Passwordless Email OTP challenge issuance, rate-limiting, and verification."""

from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import generate_otp_code, hash_otp_code, verify_otp_digest
from app.models.otp import EmailOtpChallenge
from app.models.user import User
from app.services.auth_service import create_user_record, sync_configured_admin_role
from app.services.dashboard_service import log_activity
from app.services.email_service import deliver_otp_email


def _ensure_utc(dt: datetime) -> datetime:
    """Normalize SQLite naive datetimes to UTC so comparisons never raise TypeError."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _raise_rate_limit(detail: str, retry_after_seconds: int) -> None:
    """Raise an RFC-compliant 429 error with Retry-After seconds header."""
    seconds = max(1, int(retry_after_seconds))
    raise HTTPException(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        detail=detail,
        headers={"Retry-After": str(seconds)},
    )


def _enforce_request_rate_limits(
    db: Session,
    email: str,
    purpose: str,
    client_ip: str | None,
    now: datetime,
) -> None:
    """Enforce per-email cooldown, sliding-window cap, and per-IP burst throttling."""
    settings = get_settings()
    window_start = now - timedelta(seconds=settings.OTP_RATE_LIMIT_WINDOW_SECONDS)

    # 1. Resend cooldown check for the latest challenge on (email, purpose)
    latest_for_purpose = db.execute(
        select(EmailOtpChallenge)
        .where(
            EmailOtpChallenge.email == email,
            EmailOtpChallenge.purpose == purpose,
        )
        .order_by(EmailOtpChallenge.created_at.desc())
        .limit(1)
    ).scalar_one_or_none()

    if latest_for_purpose is not None:
        elapsed = (now - _ensure_utc(latest_for_purpose.created_at)).total_seconds()
        if elapsed < settings.OTP_RESEND_COOLDOWN_SECONDS:
            wait_s = int(settings.OTP_RESEND_COOLDOWN_SECONDS - elapsed) + 1
            _raise_rate_limit(
                f"Please wait {wait_s} seconds before requesting another verification code.",
                wait_s,
            )

    # 2. Per-email sliding-window request limit
    email_count = db.execute(
        select(func.count(EmailOtpChallenge.id)).where(
            EmailOtpChallenge.email == email,
            EmailOtpChallenge.created_at >= window_start,
        )
    ).scalar_one()

    if email_count >= settings.OTP_MAX_REQUESTS_PER_WINDOW:
        _raise_rate_limit(
            "Too many verification codes requested for this email. Please try again in a few minutes.",
            settings.OTP_RATE_LIMIT_WINDOW_SECONDS,
        )

    # 3. Per-IP burst protection
    if client_ip:
        ip_limit = max(15, settings.OTP_MAX_REQUESTS_PER_WINDOW * 3)
        ip_count = db.execute(
            select(func.count(EmailOtpChallenge.id)).where(
                EmailOtpChallenge.request_ip == client_ip,
                EmailOtpChallenge.created_at >= window_start,
            )
        ).scalar_one()
        if ip_count >= ip_limit:
            _raise_rate_limit(
                "Too many verification requests from your network. Please wait before retrying.",
                settings.OTP_RATE_LIMIT_WINDOW_SECONDS,
            )


def request_email_otp(
    db: Session,
    purpose: str,
    email: str,
    full_name: str | None,
    client_ip: str | None,
) -> dict[str, object]:
    """Validate signup/login eligibility, enforce rate limits, and dispatch 6-digit OTP."""
    settings = get_settings()
    now = datetime.now(timezone.utc)
    normalized_email = email.strip().lower()

    existing_user = db.execute(
        select(User).where(User.email == normalized_email)
    ).scalar_one_or_none()

    recipient_name: str | None = None
    cleaned_name: str | None = None

    if purpose == "signup":
        if existing_user is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists. Please sign in instead.",
            )
        if not full_name or len(full_name.strip()) < 2:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Full name must be at least 2 characters.",
            )
        cleaned_name = full_name.strip()
        recipient_name = cleaned_name
    elif purpose == "login":
        if existing_user is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No workspace account found for this email. Please sign up first.",
            )
        if not existing_user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This account has been deactivated. Contact your workspace administrator.",
            )
        recipient_name = existing_user.full_name
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported verification purpose.",
        )

    _enforce_request_rate_limits(
        db=db,
        email=normalized_email,
        purpose=purpose,
        client_ip=client_ip,
        now=now,
    )

    # Invalidate any earlier active challenges for the same email & purpose (single active OTP)
    active_prior = db.execute(
        select(EmailOtpChallenge).where(
            EmailOtpChallenge.email == normalized_email,
            EmailOtpChallenge.purpose == purpose,
            EmailOtpChallenge.consumed_at.is_(None),
        )
    ).scalars().all()
    for prior in active_prior:
        prior.consumed_at = now

    otp_code = generate_otp_code(settings.OTP_LENGTH)
    otp_digest = hash_otp_code(normalized_email, purpose, otp_code)

    challenge = EmailOtpChallenge(
        email=normalized_email,
        purpose=purpose,
        pending_full_name=cleaned_name,
        otp_hash=otp_digest,
        attempts=0,
        max_attempts=settings.OTP_MAX_ATTEMPTS,
        request_ip=(client_ip or "")[:64] or None,
        expires_at=now + timedelta(seconds=settings.OTP_EXPIRE_SECONDS),
        consumed_at=None,
    )
    db.add(challenge)
    db.flush()

    try:
        delivery_mode, dev_preview = deliver_otp_email(
            recipient_email=normalized_email,
            recipient_name=recipient_name,
            otp_code=otp_code,
            purpose=purpose,
            expire_seconds=settings.OTP_EXPIRE_SECONDS,
        )
    except Exception:
        db.rollback()
        raise

    db.commit()

    return {
        "message": (
            f"Verification code generated for {normalized_email}."
            if delivery_mode == "dev_preview"
            else f"A 6-digit verification code has been sent to {normalized_email}."
        ),
        "email": normalized_email,
        "purpose": purpose,
        "expires_in_seconds": settings.OTP_EXPIRE_SECONDS,
        "resend_cooldown_seconds": settings.OTP_RESEND_COOLDOWN_SECONDS,
        "delivery_mode": delivery_mode,
        "dev_preview_otp": dev_preview,
    }


def verify_email_otp(
    db: Session,
    purpose: str,
    email: str,
    otp_code: str,
) -> User:
    """Verify a 6-digit Email OTP challenge and complete signup creation or passwordless login."""
    now = datetime.now(timezone.utc)
    normalized_email = email.strip().lower()
    cleaned_otp = otp_code.strip()

    challenge = db.execute(
        select(EmailOtpChallenge)
        .where(
            EmailOtpChallenge.email == normalized_email,
            EmailOtpChallenge.purpose == purpose,
            EmailOtpChallenge.consumed_at.is_(None),
        )
        .order_by(EmailOtpChallenge.created_at.desc())
        .limit(1)
    ).scalar_one_or_none()

    if challenge is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No active verification code found. Please request a new code.",
        )

    if _ensure_utc(challenge.expires_at) < now:
        challenge.consumed_at = now
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Your verification code has expired. Please request a new code.",
        )

    if challenge.attempts >= challenge.max_attempts:
        challenge.consumed_at = now
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many incorrect attempts. Please request a new verification code.",
        )

    if not verify_otp_digest(
        email=normalized_email,
        purpose=purpose,
        otp_code=cleaned_otp,
        expected_digest=challenge.otp_hash,
    ):
        challenge.attempts += 1
        remaining = max(0, challenge.max_attempts - challenge.attempts)
        if remaining == 0:
            challenge.consumed_at = now
        # Persist failed attempt counter BEFORE raising HTTPException so brute-force tracking sticks.
        db.commit()
        if remaining == 0:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Maximum verification attempts reached. Please request a new code.",
            )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid verification code. {remaining} attempt(s) remaining.",
        )

    # Consume challenge on valid verification
    challenge.consumed_at = now

    if purpose == "signup":
        existing = db.execute(
            select(User).where(User.email == normalized_email)
        ).scalar_one_or_none()
        if existing is not None:
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email is already registered.",
            )
        user = create_user_record(
            db=db,
            full_name=challenge.pending_full_name or "Nexora User",
            normalized_email=normalized_email,
            password_hash=None,
            email_verified=True,
            commit=True,
        )
        return user

    # purpose == "login"
    user = db.execute(
        select(User).where(User.email == normalized_email)
    ).scalar_one_or_none()
    if user is None:
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Account not found. Please sign up first.",
        )
    if not user.is_active:
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated. Contact your workspace administrator.",
        )

    if not user.email_verified:
        user.email_verified = True
        db.add(user)

    sync_configured_admin_role(db, user)
    log_activity(
        db=db,
        user_id=user.id,
        action="signed_in_otp",
        description="Signed in securely via 6-digit email OTP.",
        resource_type="auth",
        resource_id=str(user.id),
        commit=False,
    )
    db.commit()
    db.refresh(user)
    return user
