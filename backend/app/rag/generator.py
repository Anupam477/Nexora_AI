"""RAG and general conversational answer generation using Google Gemini."""

from collections.abc import Iterator, Sequence
from datetime import datetime, timezone
import logging
import time
from typing import Protocol
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from google.genai import types

from app.core.config import get_settings
from app.rag.embeddings import (
    EmbeddingConfigurationError,
    build_fast_thinking_config,
    format_gemini_error,
    get_genai_client,
    is_transient_gemini_error,
    resolve_chat_model_candidates,
    should_fallback_gemini_model,
)
from app.rag.retriever import RetrievedChunk

logger = logging.getLogger(__name__)

SYSTEM_INSTRUCTION = """You are LUNA, Nexora AI's enterprise document question-answering assistant.
Follow these strict rules:
1. Answer ONLY using facts present in the provided Document Excerpts ([S1], [S2], ...).
2. Cite supporting sources inline using [S1], [S2], etc. right next to each claim.
3. Never use outside knowledge, guesses, or fabricated statistics.
4. If the provided excerpts do not contain the answer, clearly reply: "I could not find this information in your selected documents."
5. Keep your answer concise, well-structured, and easy to read."""

GENERAL_SYSTEM_INSTRUCTION = """You are LUNA, a warm, intelligent, and natural AI assistant inside Nexora AI.
Chat naturally like ChatGPT for greetings, casual conversation, general knowledge, coding, math, brainstorming, and everyday questions.
Important conversational rules:
1. Read Recent Conversation History carefully and continue the conversation naturally. NEVER restart with "Hello!" or "Hi there!" when conversation history already exists, and reply in context to short messages like "good", "fine", "ok", or "thanks".
2. Always use the Current Local Date & Time provided below whenever the user asks for today's date, day of week, year, or current time.
3. Match the exact language and tone the user writes in (reply in English if they write in English; conversational Hinglish if they use Hinglish), keeping answers clear, helpful, and concise.
4. Only state you lack live internet access when asked for external real-time feeds (such as live weather forecasts, live sports scores, or live stock prices), and never pretend to quote private user documents unless excerpts were supplied."""


def _resolve_local_datetime(client_timezone: str | None = None) -> datetime:
    """Resolve current time in user's IANA timezone, falling back to server local clock."""
    if client_timezone and client_timezone.strip():
        try:
            return datetime.now(timezone.utc).astimezone(
                ZoneInfo(client_timezone.strip())
            )
        except (ZoneInfoNotFoundError, ValueError):
            pass
    return datetime.now().astimezone()


def build_general_system_instruction(client_timezone: str | None = None) -> str:
    """Build LUNA's conversational instruction enriched with current date, day, and time."""
    now_local = _resolve_local_datetime(client_timezone)
    tz_label = (
        client_timezone.strip()
        if client_timezone and client_timezone.strip()
        else (now_local.tzname() or "Local")
    )
    formatted_now = now_local.strftime("%A, %B %d, %Y at %I:%M %p")
    return (
        f"{GENERAL_SYSTEM_INSTRUCTION}\n"
        f"Current Local Date & Time ({tz_label}): {formatted_now}."
    )


class AnswerGenerationError(Exception):
    """Raised when LLM answer generation fails upstream."""


class AnswerGeneratorProvider(Protocol):
    """Interface shared by GeminiAnswerGenerator and offline test stubs."""

    model_name: str

    def generate_answer(
        self,
        question: str,
        chunks: Sequence[RetrievedChunk],
        chat_history: Sequence[tuple[str, str]] = (),
    ) -> str: ...

    def generate_general_answer(
        self,
        question: str,
        chat_history: Sequence[tuple[str, str]] = (),
    ) -> str: ...


def _format_history(chat_history: Sequence[tuple[str, str]]) -> str:
    """Format recent user/assistant turns into a prompt section when non-empty."""
    if not chat_history:
        return ""
    history_lines = [
        f"{'User' if role == 'user' else 'Assistant'}: {content}"
        for role, content in chat_history
    ]
    return "Recent Conversation History:\n" + "\n".join(history_lines) + "\n\n"


def format_rag_context(
    question: str,
    chunks: Sequence[RetrievedChunk],
    chat_history: Sequence[tuple[str, str]] = (),
) -> str:
    """Assemble retrieved chunks and recent chat history into a grounded user prompt."""
    source_blocks: list[str] = []
    for idx, chunk in enumerate(chunks, start=1):
        location = (
            f"Sheet: {chunk.sheet_name}"
            if chunk.sheet_name
            else f"Page: {chunk.page_number}"
        )
        source_blocks.append(
            f"[S{idx}] File: {chunk.filename} | {location} | Score: {chunk.similarity_score:.2f}\n"
            f"Excerpt:\n{chunk.content}"
        )

    history_section = _format_history(chat_history)
    return (
        "Document Excerpts:\n"
        + "\n\n---\n\n".join(source_blocks)
        + f"\n\n{history_section}Current User Question:\n{question}"
    )


class GeminiAnswerGenerator:
    """Generates both document-grounded RAG answers and natural general chat via Gemini."""

    def __init__(
        self,
        api_key: str | None = None,
        model_name: str | None = None,
        fallback_models: Sequence[str] | None = None,
        retry_delay_seconds: float = 0.35,
    ) -> None:
        settings = get_settings()
        self.api_key = (
            api_key if api_key is not None else settings.GEMINI_API_KEY
        ).strip()
        self.model_name = model_name or settings.GEMINI_CHAT_MODEL
        self.fallback_models = list(
            fallback_models
            if fallback_models is not None
            else settings.fallback_chat_model_list
        )
        self.retry_delay_seconds = max(0.0, retry_delay_seconds)

        if not self.api_key:
            raise EmbeddingConfigurationError(
                "GEMINI_API_KEY is missing. Set your API key in backend/.env to enable AI Chat."
            )

        self._client = get_genai_client(self.api_key)

    def _model_attempt_candidates(self) -> list[str]:
        return resolve_chat_model_candidates(self.model_name, self.fallback_models)

    def _build_generate_config(
        self,
        system_instruction: str,
        temperature: float,
        max_output_tokens: int,
        thinking_level: str,
        model_name: str | None = None,
    ) -> types.GenerateContentConfig:
        """Build a low-latency Gemini generation config cleanly across sync and stream calls."""
        target_model = model_name or self.model_name
        config_kwargs: dict[str, object] = {
            "system_instruction": system_instruction,
            "temperature": temperature,
            "max_output_tokens": max_output_tokens,
        }
        thinking_cfg = build_fast_thinking_config(target_model, level=thinking_level)
        if thinking_cfg is not None:
            config_kwargs["thinking_config"] = thinking_cfg
        return types.GenerateContentConfig(**config_kwargs)

    def _run_attempt_plan(self) -> list[tuple[str, float]]:
        """Try primary -> configured fallback models with 0s wait, then one brief primary retry."""
        candidates = self._model_attempt_candidates()
        plan = [(model, 0.0) for model in candidates]
        plan.append((candidates[0], self.retry_delay_seconds))
        return plan

    def _call_gemini(
        self,
        prompt: str,
        system_instruction: str,
        temperature: float,
        max_output_tokens: int = 768,
        thinking_level: str = "MINIMAL",
    ) -> str:
        """Execute a Gemini generation request with automatic transient retry and fallback."""
        plan = self._run_attempt_plan()
        last_exc: Exception | None = None

        for idx, (target_model, delay) in enumerate(plan):
            is_final_retry = idx == len(plan) - 1
            if is_final_retry and last_exc is not None and not is_transient_gemini_error(last_exc):
                break
            if delay > 0:
                time.sleep(delay)
            try:
                config = self._build_generate_config(
                    system_instruction=system_instruction,
                    temperature=temperature,
                    max_output_tokens=max_output_tokens,
                    thinking_level=thinking_level,
                    model_name=target_model,
                )
                response = self._client.models.generate_content(
                    model=target_model,
                    contents=prompt,
                    config=config,
                )
                text = (response.text or "").strip()
                if not text:
                    raise AnswerGenerationError("Gemini returned an empty response.")
                return text
            except AnswerGenerationError as exc:
                last_exc = exc
                logger.warning("Gemini model %s returned empty text (%s)", target_model, exc)
                continue
            except Exception as exc:
                last_exc = exc
                if not should_fallback_gemini_model(exc):
                    logger.warning("Gemini non-retryable error on %s: %s", target_model, exc)
                    raise AnswerGenerationError(format_gemini_error(exc)) from exc
                logger.warning(
                    "Gemini model %s failed (%s); trying next fallback/retry.",
                    target_model,
                    exc,
                )
                continue

        if isinstance(last_exc, AnswerGenerationError):
            raise last_exc
        assert last_exc is not None
        raise AnswerGenerationError(format_gemini_error(last_exc)) from last_exc

    def _stream_gemini(
        self,
        prompt: str,
        system_instruction: str,
        temperature: float,
        max_output_tokens: int = 768,
        thinking_level: str = "MINIMAL",
    ) -> Iterator[str]:
        """Yield incremental text deltas with seamless pre-first-token retry and fallback."""
        plan = self._run_attempt_plan()
        last_exc: Exception | None = None

        for idx, (target_model, delay) in enumerate(plan):
            is_final_retry = idx == len(plan) - 1
            if is_final_retry and last_exc is not None and not is_transient_gemini_error(last_exc):
                break
            if delay > 0:
                time.sleep(delay)
            emitted_any = False
            try:
                config = self._build_generate_config(
                    system_instruction=system_instruction,
                    temperature=temperature,
                    max_output_tokens=max_output_tokens,
                    thinking_level=thinking_level,
                    model_name=target_model,
                )
                for chunk in self._client.models.generate_content_stream(
                    model=target_model,
                    contents=prompt,
                    config=config,
                ):
                    piece = getattr(chunk, "text", None) or ""
                    if not emitted_any:
                        piece = piece.lstrip()
                    if piece:
                        emitted_any = True
                        yield piece
                if emitted_any:
                    return
                last_exc = AnswerGenerationError("Gemini returned an empty response.")
                logger.warning("Gemini stream %s returned empty text.", target_model)
            except AnswerGenerationError:
                raise
            except Exception as exc:
                if emitted_any:
                    logger.warning("Gemini stream %s interrupted mid-response: %s", target_model, exc)
                    raise AnswerGenerationError(format_gemini_error(exc)) from exc
                last_exc = exc
                if not should_fallback_gemini_model(exc):
                    logger.warning("Gemini stream non-retryable error on %s: %s", target_model, exc)
                    raise AnswerGenerationError(format_gemini_error(exc)) from exc
                logger.warning(
                    "Gemini stream %s failed before first token (%s); trying next fallback/retry.",
                    target_model,
                    exc,
                )
                continue

        if isinstance(last_exc, AnswerGenerationError):
            raise last_exc
        assert last_exc is not None
        raise AnswerGenerationError(format_gemini_error(last_exc)) from last_exc

    @staticmethod
    def _general_prompt(
        question: str,
        chat_history: Sequence[tuple[str, str]] = (),
    ) -> str:
        history_section = _format_history(chat_history)
        return f"{history_section}User:\n{question}"

    def generate_answer(
        self,
        question: str,
        chunks: Sequence[RetrievedChunk],
        chat_history: Sequence[tuple[str, str]] = (),
    ) -> str:
        """Generate a factual answer grounded exclusively in the retrieved chunks."""
        prompt = format_rag_context(
            question=question,
            chunks=chunks,
            chat_history=chat_history,
        )
        return self._call_gemini(
            prompt=prompt,
            system_instruction=SYSTEM_INSTRUCTION,
            temperature=0.2,
            max_output_tokens=768,
            thinking_level="MINIMAL",
        )

    def stream_answer(
        self,
        question: str,
        chunks: Sequence[RetrievedChunk],
        chat_history: Sequence[tuple[str, str]] = (),
    ) -> Iterator[str]:
        """Stream a factual document-grounded response chunk by chunk."""
        prompt = format_rag_context(
            question=question,
            chunks=chunks,
            chat_history=chat_history,
        )
        return self._stream_gemini(
            prompt=prompt,
            system_instruction=SYSTEM_INSTRUCTION,
            temperature=0.2,
            max_output_tokens=768,
            thinking_level="MINIMAL",
        )

    def generate_general_answer(
        self,
        question: str,
        chat_history: Sequence[tuple[str, str]] = (),
        client_timezone: str | None = None,
    ) -> str:
        """Generate a helpful conversational answer for greetings and general queries."""
        return self._call_gemini(
            prompt=self._general_prompt(question, chat_history),
            system_instruction=build_general_system_instruction(client_timezone),
            temperature=0.6,
            max_output_tokens=1024,
            thinking_level="MINIMAL",
        )

    def stream_general_answer(
        self,
        question: str,
        chat_history: Sequence[tuple[str, str]] = (),
        client_timezone: str | None = None,
    ) -> Iterator[str]:
        """Stream a conversational response for greetings and general queries."""
        return self._stream_gemini(
            prompt=self._general_prompt(question, chat_history),
            system_instruction=build_general_system_instruction(client_timezone),
            temperature=0.6,
            max_output_tokens=1024,
            thinking_level="MINIMAL",
        )


def get_answer_generator() -> AnswerGeneratorProvider:
    """FastAPI dependency returning the configured Gemini answer generator."""
    return GeminiAnswerGenerator()
