"""Tests for high-concurrency scaling: rate limiting, caching, SSE DB release, worker queue & S3."""

from io import BytesIO
import json
from pathlib import Path
import time

from docx import Document as DocxDocument
from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.v1.chat import _optional_generator
from app.api.v1.rag import _optional_embedder
from app.core.cache import cache_get_json, cache_set_json, reset_cache_state
from app.core.config import get_settings
from app.core.database import Base, get_db, get_session_factory
from app.core.rate_limit import reset_rate_limiter
from app.rag.embeddings import GeminiEmbeddingClient, l2_normalize
from app.main import app
from app.services import storage_service
from app.services.chat_service import stream_question_events
from app.services.queue_service import enqueue_or_run_document_indexing
from app.worker import process_job_payload


class _ScalingGen:
    model_name = "gemini-3.5-flash-lite-test"

    def generate_general_answer(self, question: str, chat_history=()) -> str:
        return f"Reply: {question}"

    def stream_general_answer(self, question: str, chat_history=()):
        yield "Stream "
        yield f"reply: {question}"


@pytest.fixture
def scaling_env(tmp_path: Path, monkeypatch):
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    reset_cache_state()
    reset_rate_limiter()
    monkeypatch.setenv("UPLOAD_DIR", str(tmp_path))
    monkeypatch.setenv("REDIS_URL", "")
    monkeypatch.setenv("RATE_LIMIT_ENABLED", "true")
    monkeypatch.setenv("RATE_LIMIT_CHAT_PER_MINUTE", "2")
    monkeypatch.setenv("GEMINI_API_KEY", "")
    get_settings.cache_clear()

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_session_factory] = lambda: TestingSessionLocal
    app.dependency_overrides[_optional_generator] = lambda: _ScalingGen()

    with TestClient(app) as client:
        yield client, TestingSessionLocal

    app.dependency_overrides.clear()
    reset_cache_state()
    reset_rate_limiter()
    get_settings.cache_clear()
    Base.metadata.drop_all(bind=engine)


def _register(client: TestClient, email: str) -> dict[str, str]:
    res = client.post(
        "/api/v1/auth/register",
        json={"full_name": "Scale User", "email": email, "password": "Password123"},
    )
    assert res.status_code == 201
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_per_user_chat_rate_limit_enforces_429(scaling_env) -> None:
    """Rate limiter blocks excess calls with 429 + Retry-After while isolating different users."""
    client, _ = scaling_env
    headers_a = _register(client, "usera@nexora.ai")
    headers_b = _register(client, "userb@nexora.ai")

    assert client.post("/api/v1/chat/ask", headers=headers_a, json={"question": "hi"}).status_code == 200
    assert client.post("/api/v1/chat/ask", headers=headers_a, json={"question": "hello"}).status_code == 200

    blocked = client.post("/api/v1/chat/ask", headers=headers_a, json={"question": "good"})
    assert blocked.status_code == 429
    assert int(blocked.headers["retry-after"]) >= 1

    # Different user keeps independent quota
    assert client.post("/api/v1/chat/ask", headers=headers_b, json={"question": "hi"}).status_code == 200


def test_embedding_query_ttl_cache_avoids_duplicate_api_calls(monkeypatch) -> None:
    """Identical normalized queries reuse cached embedding vector without calling Gemini again."""
    reset_cache_state()
    monkeypatch.setenv("REDIS_URL", "")
    monkeypatch.setenv("EMBEDDING_CACHE_TTL_SECONDS", "60")
    get_settings.cache_clear()

    client = GeminiEmbeddingClient(api_key="dummy-key", dimensionality=4)
    batch_calls = 0

    def fake_batch(contents: list[str], task_type: str) -> list[list[float]]:
        nonlocal batch_calls
        batch_calls += 1
        return [l2_normalize([1.0, 2.0, 3.0, 4.0])]

    monkeypatch.setattr(client, "_embed_batch", fake_batch)
    v1 = client.embed_query("Q4 revenue summary")
    v2 = client.embed_query("  Q4   revenue   summary ")
    assert batch_calls == 1
    assert v1 == v2

    # Local TTL cache expiry check
    cache_set_json("nexora:test:ttl", {"ok": True}, ttl_seconds=1)
    assert cache_get_json("nexora:test:ttl") == {"ok": True}
    time.sleep(1.05)
    assert cache_get_json("nexora:test:ttl") is None
    reset_cache_state()
    get_settings.cache_clear()


def test_sse_stream_releases_db_session_before_streaming(scaling_env) -> None:
    """Database session must close before streaming Gemini tokens and open anew to save reply."""
    client, TestingSessionLocal = scaling_env
    headers = _register(client, "streamdb@nexora.ai")
    me = client.get("/api/v1/auth/me", headers=headers).json()
    import uuid

    user_id = uuid.UUID(me["id"])
    active_sessions = 0
    stream_mid_active: list[int] = []

    class TrackingSessionFactory:
        def __call__(self):
            nonlocal active_sessions
            real = TestingSessionLocal()
            active_sessions += 1

            class _Wrap:
                def __enter__(self_w):
                    return real.__enter__()

                def __exit__(self_w, *exc):
                    nonlocal active_sessions
                    try:
                        return real.__exit__(*exc)
                    finally:
                        active_sessions -= 1

                def __getattr__(self_w, item):
                    return getattr(real, item)

                def close(self_w):
                    nonlocal active_sessions
                    try:
                        real.close()
                    finally:
                        active_sessions -= 1

            return _Wrap()

    gen = _ScalingGen()
    events = []
    for raw in stream_question_events(
        session_factory=TrackingSessionFactory(),
        user_id=user_id,
        question="hello",
        conversation_id=None,
        document_ids=None,
        embedder=None,
        generator=gen,
    ):
        ev = json.loads(raw.split("data:", 1)[1].strip())
        events.append(ev)
        if ev["type"] == "delta":
            stream_mid_active.append(active_sessions)

    assert active_sessions == 0
    assert stream_mid_active and all(count == 0 for count in stream_mid_active)
    assert events[-1]["type"] == "done"


def test_s3_storage_and_redis_worker_queue(tmp_path: Path, monkeypatch) -> None:
    """Verify S3 storage adapter and Redis queue/worker document processing offline."""
    store: dict[str, bytes] = {}

    class FakeBody:
        def __init__(self, data: bytes) -> None:
            self._data = data

        def read(self) -> bytes:
            return self._data

    class FakeS3:
        def put_object(self, Bucket: str, Key: str, Body: bytes):
            store[f"{Bucket}/{Key}"] = Body

        def get_object(self, Bucket: str, Key: str):
            full = f"{Bucket}/{Key}"
            if full not in store:
                raise KeyError(full)
            return {"Body": FakeBody(store[full])}

        def delete_object(self, Bucket: str, Key: str):
            store.pop(f"{Bucket}/{Key}", None)

    monkeypatch.setenv("STORAGE_BACKEND", "s3")
    monkeypatch.setenv("S3_BUCKET", "nexora-test-bucket")
    get_settings.cache_clear()
    monkeypatch.setattr(storage_service, "_s3_client_from_settings", lambda: FakeS3())

    import uuid

    uid = uuid.uuid4()
    _, key = storage_service.save_document_bytes(uid, "test.txt", b"hello-s3")
    assert storage_service.read_document_bytes(key) == b"hello-s3"
    storage_service.delete_document_file(key)
    with pytest.raises(FileNotFoundError):
        storage_service.read_document_bytes(key)

    monkeypatch.setenv("STORAGE_BACKEND", "local")
    get_settings.cache_clear()

    # Fake Redis queue test for enqueue_or_run_document_indexing + worker
    pushed: list[str] = []

    class FakeRedis:
        def lpush(self, key: str, value: str) -> None:
            pushed.append(value)

    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    from app.models.document import Document
    from app.models.user import User

    with TestingSessionLocal() as db:
        u = User(full_name="Worker User", email="worker@nexora.ai", password_hash="x")
        db.add(u)
        db.flush()
        d = Document(
            owner_id=u.id,
            title="Doc",
            filename="doc.docx",
            file_type="docx",
            file_size=12,
            storage_path="x/doc.docx",
            status="ready",
        )
        db.add(d)
        db.commit()
        db.refresh(d)

        monkeypatch.setenv("BACKGROUND_QUEUE_ENABLED", "true")
        monkeypatch.setenv("REDIS_URL", "redis://fake:6379/0")
        get_settings.cache_clear()
        monkeypatch.setattr("app.services.queue_service.get_redis_client", lambda: FakeRedis())

        mode = enqueue_or_run_document_indexing(db=db, doc=d, embedder=None)
        assert mode == "redis"
        assert d.rag_status == "queued"
        assert len(pushed) == 1
        job = json.loads(pushed[0])
        assert job["type"] == "index_document"
        assert job["document_id"] == str(d.id)

        # Ensure process_job_payload handles unknown jobs gracefully without crashing
        process_job_payload(json.dumps({"type": "noop", "document_id": str(d.id)}))

    get_settings.cache_clear()
    Base.metadata.drop_all(bind=engine)
