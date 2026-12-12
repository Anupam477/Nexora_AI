"""Comprehensive tests for Phase 6 document upload, validation, extraction, and permissions."""

from io import BytesIO
from pathlib import Path

import pytest
from docx import Document as DocxDocument
from fastapi.testclient import TestClient
from openpyxl import Workbook
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import get_settings
from app.core.database import Base, get_db, get_session_factory
from app.main import app


def _make_sample_pdf(text: str = "Nexora AI Enterprise Revenue Report") -> bytes:
    """Build a minimal standards-compliant PDF containing selectable text."""
    stream = f"BT /F1 12 Tf 72 720 Td ({text}) Tj ET".encode("latin-1")
    objs = [
        b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
        b"2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
        b"3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n",
        f"4 0 obj << /Length {len(stream)} >>\nstream\n".encode("latin-1")
        + stream
        + b"\nendstream\nendobj\n",
        b"5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
    ]

    pdf = bytearray(b"%PDF-1.4\n")
    offsets: list[int] = []
    for obj in objs:
        offsets.append(len(pdf))
        pdf.extend(obj)

    xref_pos = len(pdf)
    pdf.extend(f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n".encode("latin-1"))
    for off in offsets:
        pdf.extend(f"{off:010d} 00000 n \n".encode("latin-1"))
    pdf.extend(
        f"trailer << /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode(
            "latin-1"
        )
    )
    return bytes(pdf)


def _make_sample_docx() -> bytes:
    """Build an in-memory Word (.docx) document with paragraph and table content."""
    doc = DocxDocument()
    doc.add_paragraph("Nexora Security Policy 2026")
    table = doc.add_table(rows=2, cols=2)
    table.cell(0, 0).text = "Rule"
    table.cell(0, 1).text = "Status"
    table.cell(1, 0).text = "Encryption"
    table.cell(1, 1).text = "Enabled"
    buf = BytesIO()
    doc.save(buf)
    return buf.getvalue()


def _make_sample_xlsx() -> bytes:
    """Build an in-memory Excel (.xlsx) workbook with two worksheets."""
    wb = Workbook()
    ws1 = wb.active
    assert ws1 is not None
    ws1.title = "Revenue"
    ws1.append(["Quarter", "Amount"])
    ws1.append(["Q4", "14.8M"])

    ws2 = wb.create_sheet("Regions")
    ws2.append(["Region", "Target"])
    ws2.append(["APAC", "118%"])

    buf = BytesIO()
    wb.save(buf)
    wb.close()
    return buf.getvalue()


@pytest.fixture
def doc_env(tmp_path: Path, monkeypatch):
    """Provide isolated SQLite DB and temp upload directory for document tests."""
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    monkeypatch.setenv("UPLOAD_DIR", str(tmp_path))
    get_settings.cache_clear()

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_session_factory] = lambda: TestingSessionLocal

    with TestClient(app) as client:
        yield client, tmp_path

    app.dependency_overrides.clear()
    get_settings.cache_clear()
    Base.metadata.drop_all(bind=engine)


def _register_and_headers(client: TestClient, name: str, email: str) -> dict[str, str]:
    res = client.post(
        "/api/v1/auth/register",
        json={"full_name": name, "email": email, "password": "Password123"},
    )
    assert res.status_code == 201
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_file_validation_rejects_invalid_uploads(doc_env) -> None:
    """Reject unauthenticated, unsupported extensions, empty files, and spoofed PDFs."""
    client, _ = doc_env

    unauth = client.post(
        "/api/v1/documents/upload",
        files={"file": ("report.pdf", _make_sample_pdf(), "application/pdf")},
    )
    assert unauth.status_code == 401

    headers = _register_and_headers(client, "Owner", "owner@nexora.ai")

    bad_ext = client.post(
        "/api/v1/documents/upload",
        headers=headers,
        files={"file": ("malware.exe", b"MZ...", "application/octet-stream")},
    )
    assert bad_ext.status_code == 400

    empty = client.post(
        "/api/v1/documents/upload",
        headers=headers,
        files={"file": ("empty.pdf", b"", "application/pdf")},
    )
    assert empty.status_code == 400

    spoofed = client.post(
        "/api/v1/documents/upload",
        headers=headers,
        files={"file": ("fake.pdf", b"NOT_A_REAL_PDF", "application/pdf")},
    )
    assert spoofed.status_code == 400


def test_upload_and_extract_pdf_docx_xlsx(doc_env) -> None:
    """Verify real text extraction for PDF, DOCX, and multi-sheet Excel uploads."""
    client, _ = doc_env
    headers = _register_and_headers(client, "Anupam", "anupam@nexora.ai")

    pdf_res = client.post(
        "/api/v1/documents/upload",
        headers=headers,
        files={"file": ("q4.pdf", _make_sample_pdf(), "application/pdf")},
        data={"title": "Q4 Report"},
    )
    assert pdf_res.status_code == 201
    pdf_id = pdf_res.json()["id"]

    docx_res = client.post(
        "/api/v1/documents/upload",
        headers=headers,
        files={
            "file": (
                "policy.docx",
                _make_sample_docx(),
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )
    assert docx_res.status_code == 201
    docx_id = docx_res.json()["id"]

    xlsx_res = client.post(
        "/api/v1/documents/upload",
        headers=headers,
        files={
            "file": (
                "targets.xlsx",
                _make_sample_xlsx(),
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )
        },
    )
    assert xlsx_res.status_code == 201
    xlsx_id = xlsx_res.json()["id"]

    # Check extracted details after BackgroundTasks completion
    pdf_detail = client.get(f"/api/v1/documents/{pdf_id}", headers=headers)
    assert pdf_detail.status_code == 200
    assert pdf_detail.json()["status"] == "ready"
    assert pdf_detail.json()["total_pages"] == 1
    assert "Nexora AI Enterprise Revenue Report" in pdf_detail.json()["pages"][0]["content"]

    docx_detail = client.get(f"/api/v1/documents/{docx_id}", headers=headers)
    assert docx_detail.json()["status"] == "ready"
    assert "Encryption | Enabled" in docx_detail.json()["pages"][0]["content"]

    xlsx_detail = client.get(f"/api/v1/documents/{xlsx_id}", headers=headers)
    assert xlsx_detail.json()["status"] == "ready"
    assert xlsx_detail.json()["total_pages"] == 2
    assert xlsx_detail.json()["pages"][0]["sheet_name"] == "Revenue"
    assert xlsx_detail.json()["pages"][1]["sheet_name"] == "Regions"

    # Reprocess endpoint works cleanly
    reproc = client.post(f"/api/v1/documents/{pdf_id}/reprocess", headers=headers)
    assert reproc.status_code == 200
    assert client.get(f"/api/v1/documents/{pdf_id}/status", headers=headers).json()["status"] == "ready"


def test_document_permissions_isolation_and_delete(doc_env) -> None:
    """Enforce owner-only sharing & delete, viewer read access, and storage cleanup."""
    client, upload_dir = doc_env
    headers_a = _register_and_headers(client, "User A", "a@nexora.ai")
    headers_b = _register_and_headers(client, "User B", "b@nexora.ai")

    up = client.post(
        "/api/v1/documents/upload",
        headers=headers_a,
        files={"file": ("secret.pdf", _make_sample_pdf("Secret Data"), "application/pdf")},
    )
    doc_id = up.json()["id"]

    # User B cannot view or delete private doc
    assert client.get(f"/api/v1/documents/{doc_id}", headers=headers_b).status_code == 403
    assert client.delete(f"/api/v1/documents/{doc_id}", headers=headers_b).status_code == 403

    # User A shares with User B as viewer
    share = client.post(
        f"/api/v1/documents/{doc_id}/permissions",
        headers=headers_a,
        json={"email": "b@nexora.ai", "access_level": "viewer"},
    )
    assert share.status_code == 201
    perm_id = share.json()["id"]

    # User B can now read, list under shared scope, but still cannot reprocess or delete
    assert client.get(f"/api/v1/documents/{doc_id}", headers=headers_b).status_code == 200
    shared_list = client.get("/api/v1/documents?scope=shared", headers=headers_b).json()
    assert len(shared_list) == 1
    assert client.post(f"/api/v1/documents/{doc_id}/reprocess", headers=headers_b).status_code == 403
    assert client.delete(f"/api/v1/documents/{doc_id}", headers=headers_b).status_code == 403

    # Revoke access -> 403 again
    assert (
        client.delete(
            f"/api/v1/documents/{doc_id}/permissions/{perm_id}",
            headers=headers_a,
        ).status_code
        == 200
    )
    assert client.get(f"/api/v1/documents/{doc_id}", headers=headers_b).status_code == 403

    # Owner deletes document -> file removed from disk & 404 on fetch
    saved_files_before = list(upload_dir.rglob("*.pdf"))
    assert len(saved_files_before) == 1

    assert client.delete(f"/api/v1/documents/{doc_id}", headers=headers_a).status_code == 200
    assert client.get(f"/api/v1/documents/{doc_id}", headers=headers_a).status_code == 404
    assert list(upload_dir.rglob("*.pdf")) == []
