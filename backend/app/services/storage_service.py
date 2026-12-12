"""Storage service abstraction for uploaded documents (local disk with S3-compatible interface)."""

import re
import uuid
from pathlib import Path

from app.core.config import get_settings

_SAFE_NAME_RE = re.compile(r"[^A-Za-z0-9._-]+")


def get_upload_root() -> Path:
    """Resolve and create the base upload directory safely."""
    settings = get_settings()
    raw = Path(settings.UPLOAD_DIR)
    if not raw.is_absolute():
        backend_root = Path(__file__).resolve().parents[2]
        raw = backend_root / raw
    raw.mkdir(parents=True, exist_ok=True)
    return raw.resolve()


def sanitize_filename(original_name: str) -> str:
    """Strip directory paths and unsafe characters from user-provided filenames."""
    base_name = Path(original_name or "document").name
    cleaned = _SAFE_NAME_RE.sub("_", base_name).strip("._")
    return cleaned or "document"


def _resolve_safe_path(relative_storage_path: str) -> Path:
    """Ensure resolved path stays strictly inside upload_root (prevents path traversal)."""
    upload_root = get_upload_root()
    target = (upload_root / relative_storage_path).resolve()
    if not target.is_relative_to(upload_root):
        raise ValueError("Invalid storage path outside upload directory.")
    return target


def save_document_bytes(
    owner_id: uuid.UUID,
    original_filename: str,
    content: bytes,
) -> tuple[str, str]:
    """Save file bytes under user-scoped folder and return (safe_filename, relative_storage_path)."""
    safe_name = sanitize_filename(original_filename)
    unique_name = f"{uuid.uuid4().hex}_{safe_name}"
    relative_path = f"{owner_id}/{unique_name}"

    target = _resolve_safe_path(relative_path)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(content)
    return safe_name, relative_path


def read_document_bytes(relative_storage_path: str) -> bytes:
    """Read stored document bytes cleanly."""
    target = _resolve_safe_path(relative_storage_path)
    if not target.exists():
        raise FileNotFoundError("Stored document file could not be found on disk.")
    return target.read_bytes()


def delete_document_file(relative_storage_path: str) -> None:
    """Remove stored document file if it exists on disk."""
    try:
        target = _resolve_safe_path(relative_storage_path)
        if target.exists() and target.is_file():
            target.unlink()
    except ValueError:
        # Ignore invalid paths safely during cleanup
        return
