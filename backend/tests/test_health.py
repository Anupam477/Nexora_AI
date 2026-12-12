"""Phase 1 backend tests verifying root and health endpoints."""

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_root_endpoint() -> None:
    """Root endpoint should return API welcome metadata."""
    response = client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert "Nexora AI" in data["message"]
    assert data["health"] == "/api/v1/health"


def test_health_endpoint_structure(monkeypatch) -> None:
    """Health endpoint should return standard app metadata and database structure."""
    monkeypatch.setattr(
        "app.api.v1.health.check_database_health",
        lambda: {
            "status": "connected",
            "pgvector_enabled": True,
            "message": "PostgreSQL and pgvector are ready.",
        },
    )

    response = client.get("/api/v1/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["app_name"] == "Nexora AI"
    assert payload["database"]["status"] == "connected"
    assert payload["database"]["pgvector_enabled"] is True
