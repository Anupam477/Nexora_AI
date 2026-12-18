"""Storage service supporting local disk (dev/single-node) and S3/R2 (multi-instance scale)."""

from functools import lru_cache
import re
import uuid
from pathlib import Path

from app.core.config import get_settings

_SAFE_NAME_RE = re.compile(r"[^A-Za-z0-9._-]+")


def _is_s3_enabled() -> bool:
    settings = get_settings()
    return (
        settings.STORAGE_BACKEND.strip().lower() == "s3"
        and bool(settings.S3_BUCKET.strip())
    )


@lru_cache(maxsize=2)
def _get_s3_client(
    endpoint_url: str,
    region_name: str,
    access_key: str,
    secret_key: str,
):
    import boto3

    kwargs: dict[str, object] = {}
    if endpoint_url.strip():
        kwargs["endpoint_url"] = endpoint_url.strip()
    if region_name.strip():
        kwargs["region_name"] = region_name.strip()
    if access_key.strip() and secret_key.strip():
        kwargs["aws_access_key_id"] = access_key.strip()
        kwargs["aws_secret_access_key"] = secret_key.strip()
    return boto3.client("s3", **kwargs)


def _s3_client_from_settings():
    settings = get_settings()
    return _get_s3_client(
        settings.S3_ENDPOINT_URL,
        settings.S3_REGION,
        settings.S3_ACCESS_KEY_ID,
        settings.S3_SECRET_ACCESS_KEY,
    )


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
    """Save file bytes under user-scoped folder/prefix and return (safe_filename, storage_key)."""
    safe_name = sanitize_filename(original_filename)
    unique_name = f"{uuid.uuid4().hex}_{safe_name}"
    relative_path = f"{owner_id}/{unique_name}"

    if _is_s3_enabled():
        settings = get_settings()
        _s3_client_from_settings().put_object(
            Bucket=settings.S3_BUCKET.strip(),
            Key=relative_path,
            Body=content,
        )
        return safe_name, relative_path

    target = _resolve_safe_path(relative_path)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(content)
    return safe_name, relative_path


def read_document_bytes(relative_storage_path: str) -> bytes:
    """Read stored document bytes cleanly from local disk or S3/R2."""
    if _is_s3_enabled():
        settings = get_settings()
        try:
            obj = _s3_client_from_settings().get_object(
                Bucket=settings.S3_BUCKET.strip(),
                Key=relative_storage_path,
            )
            return bytes(obj["Body"].read())
        except Exception as exc:
            raise FileNotFoundError(
                f"Stored document file could not be retrieved from S3: {exc}"
            ) from exc

    target = _resolve_safe_path(relative_storage_path)
    if not target.exists():
        raise FileNotFoundError("Stored document file could not be found on disk.")
    return target.read_bytes()


def delete_document_file(relative_storage_path: str) -> None:
    """Remove stored document file cleanly from disk or S3/R2."""
    if _is_s3_enabled():
        try:
            settings = get_settings()
            _s3_client_from_settings().delete_object(
                Bucket=settings.S3_BUCKET.strip(),
                Key=relative_storage_path,
            )
        except Exception:
            return
        return

    try:
        target = _resolve_safe_path(relative_storage_path)
        if target.exists() and target.is_file():
            target.unlink()
    except ValueError:
        return
