"""PostgreSQL + pgvector engine, session dependency, and schema initializer."""

import logging
from collections.abc import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

# pool_pre_ping=True automatically detects and refreshes stale database connections.
_db_url = settings.normalized_database_url
_engine_kwargs: dict[str, object] = {"pool_pre_ping": True}
if _db_url.startswith("postgresql"):
    _engine_kwargs.update(
        {
            "pool_size": settings.DB_POOL_SIZE,
            "max_overflow": settings.DB_MAX_OVERFLOW,
            "pool_timeout": settings.DB_POOL_TIMEOUT,
            "pool_recycle": 1800,
            "connect_args": {"connect_timeout": 10, "prepare_threshold": None},
        }
    )

engine = create_engine(_db_url, **_engine_kwargs)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    """Base ORM class inherited by all database models."""


def get_db() -> Generator[Session, None, None]:
    """Yield a scoped SQLAlchemy database session per HTTP request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_session_factory() -> sessionmaker[Session]:
    """Return session factory for background tasks (easily overridable in tests)."""
    return SessionLocal


def init_db() -> None:
    """Register ORM models, create tables, and apply lightweight column migrations."""
    # Import models here so Base.metadata discovers all tables before creation.
    import app.models  # noqa: F401

    try:
        if engine.dialect.name == "postgresql":
            with engine.begin() as conn:
                conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector"))

        Base.metadata.create_all(bind=engine)

        if engine.dialect.name == "postgresql":
            with engine.begin() as conn:
                conn.execute(
                    text(
                        "ALTER TABLE users "
                        "ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT true, "
                        "ALTER COLUMN password_hash DROP NOT NULL"
                    )
                )
                conn.execute(
                    text(
                        "ALTER TABLE documents "
                        "ADD COLUMN IF NOT EXISTS rag_status VARCHAR(30) NOT NULL DEFAULT 'not_indexed', "
                        "ADD COLUMN IF NOT EXISTS indexed_chunks INTEGER NOT NULL DEFAULT 0, "
                        "ADD COLUMN IF NOT EXISTS rag_error TEXT"
                    )
                )
                conn.execute(
                    text(
                        "CREATE INDEX IF NOT EXISTS ix_document_chunks_content_fts "
                        "ON document_chunks USING gin (to_tsvector('english', content))"
                    )
                )

        admin_emails = get_settings().admin_email_set
        if admin_emails:
            from sqlalchemy import func as sa_func, select as sa_select
            from app.models.user import User

            with SessionLocal() as db:
                owners = (
                    db.execute(
                        sa_select(User).where(
                            sa_func.lower(User.email).in_(admin_emails),
                            User.role != "admin",
                        )
                    )
                    .scalars()
                    .all()
                )
                for owner in owners:
                    owner.role = "admin"
                    db.add(owner)
                if owners:
                    db.commit()
    except SQLAlchemyError as exc:
        logger.warning("Database table initialization skipped (%s).", exc.__class__.__name__)


def check_database_health() -> dict[str, object]:
    """Verify PostgreSQL connectivity and whether the pgvector extension is enabled."""
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
            vector_row = connection.execute(
                text("SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'vector')")
            ).scalar()

        pgvector_enabled = bool(vector_row)
        return {
            "status": "connected",
            "pgvector_enabled": pgvector_enabled,
            "message": (
                "PostgreSQL and pgvector are ready."
                if pgvector_enabled
                else "PostgreSQL connected, but the pgvector extension is not enabled."
            ),
        }
    except SQLAlchemyError as exc:
        return {
            "status": "disconnected",
            "pgvector_enabled": False,
            "message": f"PostgreSQL unreachable ({exc.__class__.__name__}). Ensure local Postgres/Docker is running.",
        }
