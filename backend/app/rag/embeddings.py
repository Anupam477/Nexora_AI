"""Gemini embedding client with Matryoshka L2 normalization and clean DI support."""

from collections.abc import Sequence
from functools import lru_cache
import hashlib
import logging
import time
from typing import Protocol

import numpy as np
from google import genai
from google.genai import types

from app.core.cache import cache_get_json, cache_set_json
from app.core.config import get_settings

logger = logging.getLogger(__name__)


@lru_cache(maxsize=4)
def get_genai_client(api_key: str) -> genai.Client:
    """Return a cached Google GenAI client so HTTP/TLS connections stay warm across calls."""
    return genai.Client(api_key=api_key.strip())


def build_fast_thinking_config(
    model_name: str,
    level: str = "MINIMAL",
) -> types.ThinkingConfig | None:
    """Minimize hidden thinking latency on reasoning-capable Gemini models."""
    lowered = (model_name or "").lower()
    if "gemini-3" in lowered:
        resolved = getattr(types.ThinkingLevel, level, types.ThinkingLevel.MINIMAL)
        return types.ThinkingConfig(thinking_level=resolved)
    if "gemini-2.5" in lowered:
        return types.ThinkingConfig(thinking_budget=0)
    return None


_TRANSIENT_GEMINI_STATUS_CODES = {429, 500, 502, 503, 504}
_TRANSIENT_GEMINI_KEYWORDS = (
    "503",
    "unavailable",
    "high demand",
    "429",
    "resource_exhausted",
    "rate limit",
    "temporarily",
    "overloaded",
    "timeout",
    "timed out",
    "502",
    "504",
    "500 internal",
    "connection reset",
    "connection aborted",
    "try again later",
)
_FALLBACK_GEMINI_KEYWORDS = _TRANSIENT_GEMINI_KEYWORDS + (
    "404",
    "not_found",
    "no longer available",
)


def _extract_gemini_status_code(exc: Exception) -> int | None:
    for attr in ("code", "status_code"):
        val = getattr(exc, attr, None)
        if isinstance(val, int):
            return val
    return None


def is_transient_gemini_error(exc: Exception) -> bool:
    """Return True when a Gemini upstream exception is a temporary spike or timeout."""
    if isinstance(exc, (TimeoutError, ConnectionError)):
        return True
    code = _extract_gemini_status_code(exc)
    if code in _TRANSIENT_GEMINI_STATUS_CODES:
        return True
    lower = str(exc).lower()
    return any(token in lower for token in _TRANSIENT_GEMINI_KEYWORDS)


def should_fallback_gemini_model(exc: Exception) -> bool:
    """Return True when switching to a fallback Gemini model or retrying is appropriate."""
    if is_transient_gemini_error(exc):
        return True
    if _extract_gemini_status_code(exc) == 404:
        return True
    lower = str(exc).lower()
    return any(token in lower for token in _FALLBACK_GEMINI_KEYWORDS)


def resolve_chat_model_candidates(
    primary_model: str,
    fallback_models: Sequence[str] | None = None,
) -> list[str]:
    """Build ordered unique Gemini chat model candidates starting with primary_model."""
    extras = (
        fallback_models
        if fallback_models is not None
        else get_settings().fallback_chat_model_list
    )
    candidates: list[str] = []
    for name in [primary_model, *extras]:
        cleaned = (name or "").strip()
        if cleaned and cleaned not in candidates:
            candidates.append(cleaned)
    return candidates


def format_gemini_error(exc: Exception) -> str:
    """Convert raw Google SDK exceptions into concise, user-friendly UI error text."""
    lower = str(exc).lower()
    code = _extract_gemini_status_code(exc)
    if "exceeded your current quota" in lower or "billing" in lower:
        return "AI usage quota has been temporarily reached. Please try again shortly."
    if is_transient_gemini_error(exc):
        return "LUNA is experiencing high AI demand right now. Please try again in a few seconds."
    if code in (401, 403) or any(
        k in lower for k in ("api_key", "unauthenticated", "permission_denied")
    ):
        return "AI service authentication failed. Please verify the Gemini API key configuration."
    return "LUNA couldn't generate a response right now. Please try again in a moment."


class EmbeddingConfigurationError(Exception):
    """Raised when GEMINI_API_KEY is missing or empty."""


class EmbeddingServiceError(Exception):
    """Raised when embedding generation fails upstream."""


class EmbeddingProvider(Protocol):
    """Interface shared by GeminiEmbeddingClient and deterministic test stubs."""

    def embed_documents(self, texts: list[str]) -> list[list[float]]: ...

    def embed_query(self, query: str) -> list[float]: ...


def l2_normalize(values: list[float]) -> list[float]:
    """L2-normalize embedding vectors (required for truncated gemini-embedding-001)."""
    arr = np.asarray(values, dtype=np.float64)
    norm = float(np.linalg.norm(arr))
    if norm == 0.0:
        return [0.0 for _ in values]
    return (arr / norm).astype(float).tolist()


class GeminiEmbeddingClient:
    """Generates normalized 768-dim embeddings via Google GenAI SDK."""

    def __init__(
        self,
        api_key: str | None = None,
        model: str | None = None,
        dimensionality: int | None = None,
        batch_size: int = 50,
    ) -> None:
        settings = get_settings()
        self.api_key = (api_key if api_key is not None else settings.GEMINI_API_KEY).strip()
        self.model = model or settings.GEMINI_EMBEDDING_MODEL
        self.dimensionality = dimensionality or settings.EMBEDDING_DIMENSION
        self.batch_size = batch_size

        if not self.api_key:
            raise EmbeddingConfigurationError(
                "GEMINI_API_KEY is missing. Set your API key in backend/.env."
            )

        self._client = get_genai_client(self.api_key)

    def _embed_batch(self, contents: list[str], task_type: str) -> list[list[float]]:
        last_exc: Exception | None = None
        for attempt in range(2):
            if attempt > 0:
                time.sleep(0.35)
            try:
                response = self._client.models.embed_content(
                    model=self.model,
                    contents=contents,
                    config=types.EmbedContentConfig(
                        task_type=task_type,
                        output_dimensionality=self.dimensionality,
                    ),
                )
                vectors: list[list[float]] = []
                for emb in response.embeddings or []:
                    vectors.append(l2_normalize(list(emb.values or [])))
                return vectors
            except Exception as exc:
                last_exc = exc
                if attempt == 0 and is_transient_gemini_error(exc):
                    logger.warning("Gemini embedding transient error; retrying once: %s", exc)
                    continue
                logger.warning("Gemini embedding request failed: %s", exc)
                raise EmbeddingServiceError(format_gemini_error(exc)) from exc
        assert last_exc is not None
        raise EmbeddingServiceError(format_gemini_error(last_exc)) from last_exc

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        """Embed document chunks in safe batches using RETRIEVAL_DOCUMENT task type."""
        if not texts:
            return []

        all_vectors: list[list[float]] = []
        for start in range(0, len(texts), self.batch_size):
            batch = texts[start : start + self.batch_size]
            all_vectors.extend(self._embed_batch(batch, task_type="RETRIEVAL_DOCUMENT"))
        return all_vectors

    def embed_query(self, query: str) -> list[float]:
        """Embed a user query using RETRIEVAL_QUERY task type with Redis/local TTL cache."""
        settings = get_settings()
        ttl = settings.EMBEDDING_CACHE_TTL_SECONDS
        normalized = " ".join(query.strip().split())
        cache_key = ""
        if ttl > 0 and normalized:
            digest = hashlib.sha256(
                f"{self.model}:{self.dimensionality}:{normalized}".encode("utf-8")
            ).hexdigest()[:32]
            cache_key = f"nexora:emb:{digest}"
            cached = cache_get_json(cache_key)
            if isinstance(cached, list) and len(cached) == self.dimensionality:
                return [float(x) for x in cached]

        vectors = self._embed_batch([query], task_type="RETRIEVAL_QUERY")
        if not vectors:
            raise EmbeddingServiceError("Query embedding returned empty response.")
        if cache_key and ttl > 0:
            cache_set_json(cache_key, vectors[0], ttl_seconds=ttl)
        return vectors[0]


def get_embedder() -> EmbeddingProvider:
    """FastAPI dependency returning the configured Gemini embedding client."""
    return GeminiEmbeddingClient()
