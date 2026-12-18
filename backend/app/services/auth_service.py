"""Business logic for user registration and authentication."""

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_password, verify_password
from app.models.user import User
from app.schemas.auth import RegisterRequest
from app.services.dashboard_service import log_activity


def sync_configured_admin_role(db: Session, user: User) -> bool:
    """Promote accounts configured in ADMIN_EMAILS to admin automatically."""
    admin_emails = get_settings().admin_email_set
    if (
        admin_emails
        and user.email.strip().lower() in admin_emails
        and user.role != "admin"
    ):
        user.role = "admin"
        db.add(user)
        return True
    return False


def create_user_record(
    db: Session,
    full_name: str,
    normalized_email: str,
    password_hash: str | None,
    email_verified: bool = True,
    commit: bool = True,
) -> User:
    """Assign admin to configured ADMIN_EMAILS (or first user when ADMIN_EMAILS is unset)."""
    admin_emails = get_settings().admin_email_set
    total_users = db.execute(select(func.count(User.id))).scalar_one()
    if admin_emails:
        assigned_role = "admin" if normalized_email in admin_emails else "member"
    else:
        assigned_role = "admin" if total_users == 0 else "member"

    user = User(
        full_name=full_name.strip(),
        email=normalized_email,
        password_hash=password_hash,
        role=assigned_role,
        email_verified=email_verified,
        is_active=True,
    )
    db.add(user)
    db.flush()
    log_activity(
        db=db,
        user_id=user.id,
        action="account_created",
        description=f"Account created with {assigned_role} role.",
        resource_type="auth",
        resource_id=str(user.id),
        commit=False,
    )
    if commit:
        db.commit()
        db.refresh(user)
    return user


def register_user(db: Session, payload: RegisterRequest) -> User:
    """Create a new user account after validating email uniqueness."""
    normalized_email = payload.email.strip().lower()

    existing = db.execute(
        select(User).where(User.email == normalized_email)
    ).scalar_one_or_none()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email is already registered.",
        )

    return create_user_record(
        db=db,
        full_name=payload.full_name,
        normalized_email=normalized_email,
        password_hash=hash_password(payload.password),
        email_verified=True,
        commit=True,
    )


def authenticate_user(db: Session, email: str, password: str) -> User:
    """Verify email and password; raise 401/403 on invalid, passwordless, or disabled accounts."""
    normalized_email = email.strip().lower()
    user = db.execute(
        select(User).where(User.email == normalized_email)
    ).scalar_one_or_none()

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if not user.password_hash:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This account uses passwordless Email OTP authentication.",
        )

    if not verify_password(password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated. Contact your workspace administrator.",
        )

    sync_configured_admin_role(db, user)
    log_activity(
        db=db,
        user_id=user.id,
        action="signed_in",
        description="Signed in to Nexora AI workspace.",
        resource_type="auth",
        resource_id=str(user.id),
    )
    return user
