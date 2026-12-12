"""Shared FastAPI route dependencies for authentication and role enforcement."""

import uuid

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import InvalidTokenError, decode_access_token
from app.models.user import User

bearer_scheme = HTTPBearer(auto_error=False)


def _extract_token(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None,
) -> str | None:
    """Read JWT either from Authorization Bearer header or HttpOnly session cookie."""
    if credentials and credentials.credentials:
        return credentials.credentials
    settings = get_settings()
    return request.cookies.get(settings.AUTH_COOKIE_NAME)


def _resolve_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None,
    db: Session,
) -> tuple[User | None, str | None]:
    """Validate optional JWT and return (user, error_detail)."""
    token = _extract_token(request, credentials)
    if not token:
        return None, "Authentication required. Please log in."

    try:
        payload = decode_access_token(token)
        user_id_str = payload.get("sub")
        if not user_id_str:
            raise InvalidTokenError("Missing subject claim")
        user_uuid = uuid.UUID(str(user_id_str))
    except (InvalidTokenError, ValueError):
        return None, "Invalid or expired session token."

    user = db.execute(select(User).where(User.id == user_uuid)).scalar_one_or_none()
    if user is None or not user.is_active:
        return None, "User account not found or deactivated."

    return user, None


def get_optional_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User | None:
    """Return authenticated user if session exists, or None without throwing 401."""
    user, _ = _resolve_user(request, credentials, db)
    return user


def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Validate the caller's JWT and return the active User record."""
    user, error_detail = _resolve_user(request, credentials, db)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=error_detail or "Authentication required. Please log in.",
        )
    return user


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    """Restrict access to workspace administrators only."""
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin privileges required for this action.",
        )
    return current_user
