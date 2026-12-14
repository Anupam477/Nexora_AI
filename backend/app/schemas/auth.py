"""Pydantic schemas for authentication requests and responses."""

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

OtpPurpose = Literal["signup", "login"]


class OtpRequestPayload(BaseModel):
    """Payload to request a 6-digit verification OTP for passwordless signup or login."""

    purpose: OtpPurpose
    email: EmailStr
    full_name: str | None = Field(default=None, max_length=120)

    @field_validator("full_name")
    @classmethod
    def clean_optional_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if cleaned and len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 characters.")
        return cleaned or None


class OtpRequestResponse(BaseModel):
    """Metadata returned after issuing and dispatching a 6-digit OTP."""

    message: str
    email: EmailStr
    purpose: OtpPurpose
    expires_in_seconds: int
    resend_cooldown_seconds: int
    delivery_mode: Literal["smtp", "dev_preview"]
    dev_preview_otp: str | None = None


class OtpVerifyPayload(BaseModel):
    """Payload to verify a 6-digit OTP and issue a session token."""

    purpose: OtpPurpose
    email: EmailStr
    otp: str = Field(..., min_length=6, max_length=6)

    @field_validator("otp")
    @classmethod
    def validate_six_digit_otp(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) != 6 or not cleaned.isdigit():
            raise ValueError("Verification code must be a 6-digit number.")
        return cleaned


class RegisterRequest(BaseModel):
    """Payload required to register a new user account."""

    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)

    @field_validator("full_name")
    @classmethod
    def strip_full_name(cls, value: str) -> str:
        """Trim surrounding whitespace and reject blank names."""
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 characters.")
        return cleaned

    @field_validator("password")
    @classmethod
    def validate_password_strength(cls, value: str) -> str:
        """Ensure password contains at least one letter and one digit."""
        if not any(ch.isalpha() for ch in value) or not any(ch.isdigit() for ch in value):
            raise ValueError(
                "Password must contain at least one letter and one number."
            )
        return value


class LoginRequest(BaseModel):
    """Payload required for user login."""

    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class UserResponse(BaseModel):
    """Safe public representation of a user (never includes password_hash)."""

    id: uuid.UUID
    full_name: str
    email: EmailStr
    role: str
    email_verified: bool = True
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AuthResponse(BaseModel):
    """Response returned on successful signup or login."""

    message: str
    user: UserResponse
    access_token: str
    token_type: str = "bearer"


class UpdateProfileRequest(BaseModel):
    """Payload to update the current user's display name."""

    full_name: str = Field(..., min_length=2, max_length=120)

    @field_validator("full_name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 characters.")
        return cleaned


class SessionStatusResponse(BaseModel):
    """Non-error session check response so public pages avoid noisy 401 console logs."""

    authenticated: bool
    user: UserResponse | None = None
