"""Distributed Redis + in-memory sliding-window API rate limiting for traffic protection."""

from collections import deque
from collections.abc import Callable
import threading
import time

from fastapi import Depends, HTTPException, Request, status

from app.api.deps import get_optional_user
from app.core.cache import get_redis_client
from app.core.config import get_settings
from app.models.user import User

_local_lock = threading.Lock()
_local_buckets: dict[str, deque[float]] = {}


def reset_rate_limiter() -> None:
    """Clear in-memory rate-limit counters (useful for deterministic unit tests)."""
    with _local_lock:
        _local_buckets.clear()


def _resolve_client_ip(request: Request) -> str:
    """Extract client IP honoring trusted reverse-proxy X-Forwarded-For / X-Real-IP headers."""
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        first_hop = forwarded.split(",")[0].strip()
        if first_hop:
            return first_hop
    real_ip = request.headers.get("x-real-ip")
    if real_ip and real_ip.strip():
        return real_ip.strip()
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def check_rate_limit(
    bucket: str,
    subject_key: str,
    max_requests: int,
    window_seconds: int = 60,
) -> tuple[bool, int]:
    """Return (allowed, retry_after_seconds) using Redis atomic counters or local sliding window."""
    if max_requests <= 0:
        return True, 0

    redis_client = get_redis_client()
    if redis_client is not None:
        window_bucket = int(time.time() // window_seconds)
        key = f"nexora:rl:{bucket}:{subject_key}:{window_bucket}"
        try:
            pipe = redis_client.pipeline()
            pipe.incr(key)
            pipe.expire(key, window_seconds + 2)
            count, _ = pipe.execute()
            if int(count) > max_requests:
                retry_after = max(1, window_seconds - int(time.time() % window_seconds))
                return False, retry_after
            return True, 0
        except Exception:
            # Fall back to thread-safe local sliding window cleanly if Redis blips.
            pass

    now = time.monotonic()
    cutoff = now - window_seconds
    mem_key = f"{bucket}:{subject_key}"
    with _local_lock:
        q = _local_buckets.get(mem_key)
        if q is None:
            q = deque()
            _local_buckets[mem_key] = q
        while q and q[0] <= cutoff:
            q.popleft()
        if len(q) >= max_requests:
            retry_after = max(1, int(window_seconds - (now - q[0])) + 1)
            return False, retry_after
        q.append(now)
    return True, 0


def rate_limit(
    bucket: str,
    limit_getter: Callable[[], int],
    window_seconds: int = 60,
) -> Callable[..., None]:
    """FastAPI dependency enforcing per-user (or per-IP) traffic limits with HTTP 429."""

    def _enforcer(
        request: Request,
        current_user: User | None = Depends(get_optional_user),
    ) -> None:
        settings = get_settings()
        if not settings.RATE_LIMIT_ENABLED:
            return
        max_requests = int(limit_getter())
        subject = (
            f"user:{current_user.id}"
            if current_user is not None
            else f"ip:{_resolve_client_ip(request)}"
        )
        allowed, retry_after = check_rate_limit(
            bucket=bucket,
            subject_key=subject,
            max_requests=max_requests,
            window_seconds=window_seconds,
        )
        if not allowed:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=(
                    f"Rate limit exceeded for {bucket}. "
                    f"Please wait {retry_after} second(s) and try again."
                ),
                headers={"Retry-After": str(retry_after)},
            )

    return _enforcer


rate_limit_chat = rate_limit(
    "chat", lambda: get_settings().RATE_LIMIT_CHAT_PER_MINUTE, window_seconds=60
)
rate_limit_upload = rate_limit(
    "upload", lambda: get_settings().RATE_LIMIT_UPLOAD_PER_MINUTE, window_seconds=60
)
rate_limit_search = rate_limit(
    "search", lambda: get_settings().RATE_LIMIT_SEARCH_PER_MINUTE, window_seconds=60
)
