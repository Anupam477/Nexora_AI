"""Pydantic schemas for authentication requests and responses."""

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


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
            raise ValueError("Full name kam se kam 2 characters ka hona chahiye.")
        return cleaned

    @field_validator("password")
    @classmethod
    def validate_password_strength(cls, value: str) -> str:
        """Ensure password contains at least one letter and one digit."""
        if not any(ch.isalpha() for ch in value) or not any(ch.isdigit() for ch in value):
            raise ValueError(
                "Password mein kam se kam ek letter aur ek number hona chahiye."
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
            raise ValueError("Full name kam se kam 2 characters ka hona chahiye.")
        return cleaned


class SessionStatusResponse(BaseModel):
    """Non-error session check response so public pages avoid noisy 401 console logs."""

    authenticated: bool
    user: UserResponse | None = None
