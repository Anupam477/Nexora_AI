"""Authentication API endpoints: register, login, logout, and current profile."""

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_optional_user
from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import create_access_token
from app.models.user import User
from app.schemas.auth import (
    AuthResponse,
    LoginRequest,
    RegisterRequest,
    SessionStatusResponse,
    UpdateProfileRequest,
    UserResponse,
)
from app.services.auth_service import authenticate_user, register_user

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _set_auth_cookie(response: Response, token: str) -> None:
    """Store JWT in an HttpOnly SameSite=Lax cookie to protect against XSS theft."""
    settings = get_settings()
    response.set_cookie(
        key=settings.AUTH_COOKIE_NAME,
        value=token,
        httponly=True,
        samesite="lax",
        secure=settings.AUTH_COOKIE_SECURE,
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/",
    )


@router.post(
    "/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(
    payload: RegisterRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthResponse:
    """Register a new user account and start an authenticated session."""
    user = register_user(db, payload)
    token = create_access_token(user_id=str(user.id), role=user.role)
    _set_auth_cookie(response, token)
    return AuthResponse(
        message="Account created successfully.",
        user=UserResponse.model_validate(user),
        access_token=token,
    )


@router.post("/login", response_model=AuthResponse)
def login(
    payload: LoginRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthResponse:
    """Authenticate an existing user and issue a session token."""
    user = authenticate_user(db, payload.email, payload.password)
    token = create_access_token(user_id=str(user.id), role=user.role)
    _set_auth_cookie(response, token)
    return AuthResponse(
        message="Login successful.",
        user=UserResponse.model_validate(user),
        access_token=token,
    )


@router.post("/logout")
def logout(response: Response) -> dict[str, str]:
    """Clear the authentication session cookie."""
    settings = get_settings()
    response.delete_cookie(
        key=settings.AUTH_COOKIE_NAME,
        path="/",
        httponly=True,
        samesite="lax",
        secure=settings.AUTH_COOKIE_SECURE,
    )
    return {"message": "Logged out successfully."}


@router.get("/session", response_model=SessionStatusResponse)
def read_session_status(
    current_user: User | None = Depends(get_optional_user),
) -> SessionStatusResponse:
    """Return 200 session status for public pages without triggering browser 401 errors."""
    return SessionStatusResponse(
        authenticated=current_user is not None,
        user=UserResponse.model_validate(current_user) if current_user else None,
    )


@router.get("/me", response_model=UserResponse)
def read_current_user(current_user: User = Depends(get_current_user)) -> UserResponse:
    """Return the currently authenticated user's profile."""
    return UserResponse.model_validate(current_user)


@router.patch("/me", response_model=UserResponse)
def update_current_user_profile(
    payload: UpdateProfileRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserResponse:
    """Update the authenticated user's display name."""
    current_user.full_name = payload.full_name
    db.add(current_user)
    db.commit()
    db.refresh(current_user)
    return UserResponse.model_validate(current_user)
