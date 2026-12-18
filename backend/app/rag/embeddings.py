"""Gemini embedding client with Matryoshka L2 normalization and clean DI support."""

from functools import lru_cache
import hashlib
from typing import Protocol

import numpy as np
from google import genai
from google.genai import types

from app.core.cache import cache_get_json, cache_set_json
from app.core.config import get_settings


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
            raise EmbeddingServiceError(
                f"Gemini embedding request failed: {exc}"
            ) from exc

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
