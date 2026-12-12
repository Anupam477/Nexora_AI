"""Grounded RAG answer generation using Google Gemini with strict source citation rules."""

from typing import Protocol, Sequence

from google import genai
from google.genai import types

from app.core.config import get_settings
from app.rag.embeddings import EmbeddingConfigurationError
from app.rag.retriever import RetrievedChunk

SYSTEM_INSTRUCTION = """You are Nexora AI, an enterprise document question-answering assistant.
Follow these strict rules:
1. Answer ONLY using facts present in the provided Document Excerpts ([S1], [S2], ...).
2. Cite supporting sources inline using [S1], [S2], etc. right next to each claim.
3. Never use outside knowledge, guesses, or fabricated statistics.
4. If the provided excerpts do not contain the answer, clearly reply: "I could not find this information in your selected documents."
5. Keep your answer concise, well-structured, and easy to read."""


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

    history_lines: list[str] = []
    for role, content in chat_history:
        label = "User" if role == "user" else "Assistant"
        history_lines.append(f"{label}: {content}")

    history_section = (
        "Recent Conversation History:\n" + "\n".join(history_lines) + "\n\n"
        if history_lines
        else ""
    )

    return (
        f"Document Excerpts:\n"
        + "\n\n---\n\n".join(source_blocks)
        + f"\n\n{history_section}Current User Question:\n{question}"
    )


class GeminiAnswerGenerator:
    """Generates grounded, source-cited answers via Google Gemini 3.5 Flash Lite."""

    def __init__(
        self,
        api_key: str | None = None,
        model_name: str | None = None,
    ) -> None:
        settings = get_settings()
        self.api_key = (
            api_key if api_key is not None else settings.GEMINI_API_KEY
        ).strip()
        self.model_name = model_name or settings.GEMINI_CHAT_MODEL

        if not self.api_key:
            raise EmbeddingConfigurationError(
                "GEMINI_API_KEY missing hai. AI Chat chalane ke liye backend/.env mein API key set karein."
            )

        self._client = genai.Client(api_key=self.api_key)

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
        try:
            response = self._client.models.generate_content(
                model=self.model_name,
                contents=prompt,
                config=types.GenerateContentConfig(
                    system_instruction=SYSTEM_INSTRUCTION,
                    temperature=0.2,
                ),
            )
            text = (response.text or "").strip()
            if not text:
                raise AnswerGenerationError("Gemini returned an empty response.")
            return text
        except AnswerGenerationError:
            raise
        except Exception as exc:
            raise AnswerGenerationError(
                f"Gemini response generate karne mein error aaya: {exc}"
            ) from exc


def get_answer_generator() -> AnswerGeneratorProvider:
    """FastAPI dependency returning the configured Gemini answer generator."""
    return GeminiAnswerGenerator()
