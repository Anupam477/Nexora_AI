"""PostgreSQL + pgvector engine, session dependency, and schema initializer."""

import logging
from collections.abc import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

# pool_pre_ping=True purane broken connections ko automatically detect karke refresh karta hai.
_engine_kwargs: dict[str, object] = {"pool_pre_ping": True}
if settings.DATABASE_URL.startswith("postgresql"):
    _engine_kwargs.update(
        {
            "pool_size": 10,
            "max_overflow": 20,
            "pool_recycle": 1800,
            "connect_args": {"connect_timeout": 2},
        }
    )

engine = create_engine(settings.DATABASE_URL, **_engine_kwargs)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    """Base ORM class jisse sabhi database models inherit karenge."""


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
    # Models ko yahan import karna zaroori hai taaki Base.metadata ko saari tables pata chalein.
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
                else "PostgreSQL connected, lekin pgvector extension enabled nahi hai."
            ),
        }
    except SQLAlchemyError as exc:
        return {
            "status": "disconnected",
            "pgvector_enabled": False,
            "message": f"PostgreSQL unreachable ({exc.__class__.__name__}). Ensure local Postgres/Docker is running.",
        }
