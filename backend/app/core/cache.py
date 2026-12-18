"""Redis client + bounded in-memory TTL cache fallback for high-concurrency workloads."""

from functools import lru_cache
import json
import logging
import threading
import time
from typing import Any

from app.core.config import get_settings

logger = logging.getLogger(__name__)

_LOCAL_CACHE_MAX = 512
_local_lock = threading.Lock()
_local_cache: dict[str, tuple[float, str]] = {}


@lru_cache(maxsize=4)
def get_redis_client(redis_url: str | None = None):
    """Return a pooled Redis client when configured & reachable, else None cleanly."""
    url = (redis_url if redis_url is not None else get_settings().REDIS_URL).strip()
    if not url:
        return None
    try:
        import redis

        client = redis.Redis.from_url(
            url,
            decode_responses=True,
            socket_connect_timeout=0.5,
            socket_timeout=0.5,
            health_check_interval=30,
        )
        client.ping()
        return client
    except Exception as exc:
        logger.warning("Redis unavailable (%s); falling back to local memory store.", exc)
        return None


def reset_cache_state() -> None:
    """Clear local fallback cache and cached Redis handle (for test isolation)."""
    get_redis_client.cache_clear()
    with _local_lock:
        _local_cache.clear()


def cache_get_json(key: str) -> Any | None:
    """Read a JSON-serialized cached value from Redis or bounded in-memory TTL cache."""
    client = get_redis_client()
    if client is not None:
        try:
            raw = client.get(key)
            if raw is None:
                return None
            return json.loads(raw)
        except Exception:
            pass

    now = time.monotonic()
    with _local_lock:
        entry = _local_cache.get(key)
        if entry is None:
            return None
        expires_at, raw = entry
        if now >= expires_at:
            _local_cache.pop(key, None)
            return None
        return json.loads(raw)


def cache_set_json(key: str, value: Any, ttl_seconds: int = 900) -> None:
    """Store a JSON-serialized value in Redis (with TTL) or bounded local TTL cache."""
    if ttl_seconds <= 0:
        return
    serialized = json.dumps(value)

    client = get_redis_client()
    if client is not None:
        try:
            client.setex(key, ttl_seconds, serialized)
            return
        except Exception:
            pass

    expires_at = time.monotonic() + ttl_seconds
    with _local_lock:
        if len(_local_cache) >= _LOCAL_CACHE_MAX and key not in _local_cache:
            # Evict expired entries first, then oldest inserted key cleanly.
            now = time.monotonic()
            expired_keys = [k for k, (exp, _) in _local_cache.items() if now >= exp]
            for k in expired_keys:
                _local_cache.pop(k, None)
            if len(_local_cache) >= _LOCAL_CACHE_MAX:
                _local_cache.pop(next(iter(_local_cache)), None)
        _local_cache[key] = (expires_at, serialized)
