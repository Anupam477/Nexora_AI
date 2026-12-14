"""Export SQLAlchemy ORM models so Base.metadata discovers all tables."""

from app.models.activity import ActivityLog
from app.models.chat import Conversation, Message
from app.models.document import (
    Document,
    DocumentChunk,
    DocumentPage,
    DocumentPermission,
)
from app.models.otp import EmailOtpChallenge
from app.models.user import User

__all__ = [
    "User",
    "EmailOtpChallenge",
    "Document",
    "DocumentPage",
    "DocumentChunk",
    "DocumentPermission",
    "ActivityLog",
    "Conversation",
    "Message",
]
