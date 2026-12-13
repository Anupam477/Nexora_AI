"""FastAPI application entry point for Nexora AI."""

from contextlib import asynccontextmanager
import logging
import time

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.core.database import init_db
from app.rag.embeddings import EmbeddingConfigurationError, EmbeddingServiceError
from app.rag.generator import AnswerGenerationError

logger = logging.getLogger(__name__)
settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Verify production security config and initialize DB tables on startup."""
    for warning in settings.validate_runtime_security():
        logger.warning(warning)
    init_db()
    yield


show_docs = settings.DEBUG or settings.ENVIRONMENT.strip().lower() != "production"

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Enterprise RAG Platform API powered by FastAPI, PostgreSQL + pgvector, and Gemini.",
    docs_url="/docs" if show_docs else None,
    redoc_url="/redoc" if show_docs else None,
    openapi_url="/openapi.json" if show_docs else None,
    lifespan=lifespan,
)

# Performance optimization: automatically gzip JSON responses larger than 1 KB.
app.add_middleware(GZipMiddleware, minimum_size=1000)


@app.middleware("http")
async def add_security_and_timing_headers(request: Request, call_next):
    """Attach standard HTTP security headers and request duration telemetry."""
    started = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = round((time.perf_counter() - started) * 1000, 2)

    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault(
        "Permissions-Policy", "camera=(), microphone=(), geolocation=()"
    )
    response.headers["X-Response-Time-Ms"] = str(elapsed_ms)
    return response


# Keep CORS middleware outermost so preflight and error responses include CORS headers.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)

# Mount all v1 endpoints under the /api/v1 prefix.
app.include_router(api_router, prefix="/api/v1")


@app.exception_handler(EmbeddingConfigurationError)
async def handle_embedding_config_error(
    _request: Request, exc: EmbeddingConfigurationError
) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content={"detail": str(exc)},
    )


@app.exception_handler(EmbeddingServiceError)
@app.exception_handler(AnswerGenerationError)
async def handle_upstream_ai_error(_request: Request, exc: Exception) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_502_BAD_GATEWAY,
        content={"detail": str(exc)},
    )


@app.get("/", tags=["Root"])
def root() -> dict[str, str]:
    """Friendly root endpoint pointing developers to Swagger docs and health check."""
    return {
        "message": f"Welcome to {settings.APP_NAME} API",
        "docs": "/docs" if show_docs else "disabled",
        "health": "/api/v1/health",
    }
