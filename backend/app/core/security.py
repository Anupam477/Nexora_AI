"""Argon2 hashing, cryptographic OTP HMAC digests, and JWT access token utilities."""

import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any

import jwt
from jwt import InvalidTokenError
from pwdlib import PasswordHash

from app.core.config import get_settings

# PasswordHash.recommended() uses Argon2id, the industry-standard password hashing algorithm.
password_hasher = PasswordHash.recommended()


def hash_password(plain_password: str) -> str:
    """Hash a plain-text password using Argon2id."""
    return password_hasher.hash(plain_password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plain-text password against its stored Argon2id hash."""
    return password_hasher.verify(plain_password, hashed_password)


def generate_otp_code(length: int = 6) -> str:
    """Generate a CSPRNG zero-padded numeric verification code."""
    bound = 10**length
    return f"{secrets.randbelow(bound):0{length}d}"


def hash_otp_code(email: str, purpose: str, otp_code: str) -> str:
    """Compute a keyed HMAC-SHA256 digest so plaintext OTPs are never stored."""
    settings = get_settings()
    secret = (settings.OTP_HASH_PEPPER or settings.JWT_SECRET_KEY).encode("utf-8")
    message = f"{purpose}:{email.strip().lower()}:{otp_code.strip()}".encode("utf-8")
    return hmac.new(secret, message, hashlib.sha256).hexdigest()


def verify_otp_digest(
    email: str,
    purpose: str,
    otp_code: str,
    expected_digest: str,
) -> bool:
    """Verify an incoming OTP code in constant time to prevent timing side-channels."""
    candidate = hash_otp_code(email=email, purpose=purpose, otp_code=otp_code)
    return hmac.compare_digest(candidate, expected_digest)


def create_access_token(
    user_id: str,
    role: str,
    expires_delta: timedelta | None = None,
) -> str:
    """Generate a signed HS256 JWT access token for an authenticated user."""
    settings = get_settings()
    now = datetime.now(timezone.utc)
    expire = now + (
        expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    payload: dict[str, Any] = {
        "sub": user_id,
        "role": role,
        "iat": now,
        "exp": expire,
    }
    return jwt.encode(
        payload,
        settings.JWT_SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )


def decode_access_token(token: str) -> dict[str, Any]:
    """Decode and validate a JWT access token; raises InvalidTokenError on failure."""
    settings = get_settings()
    return jwt.decode(
        token,
        settings.JWT_SECRET_KEY,
        algorithms=[settings.JWT_ALGORITHM],
    )


__all__ = [
    "InvalidTokenError",
    "hash_password",
    "verify_password",
    "generate_otp_code",
    "hash_otp_code",
    "verify_otp_digest",
    "create_access_token",
    "decode_access_token",
]
