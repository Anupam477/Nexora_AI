"""RAG and general conversational answer generation using Google Gemini."""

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

GENERAL_SYSTEM_INSTRUCTION = """You are Nexora AI, a friendly, concise, and helpful AI assistant.
Handle greetings, everyday conversations, and general knowledge questions naturally like a modern AI chat assistant.
Do not pretend to quote or cite the user's private documents unless document context was supplied.
Keep answers clear, accurate, well-formatted, and concise."""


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
    ) -> None:
        settings = get_settings()
        self.api_key = (
            api_key if api_key is not None else settings.GEMINI_API_KEY
        ).strip()
        self.model_name = model_name or settings.GEMINI_CHAT_MODEL

        if not self.api_key:
            raise EmbeddingConfigurationError(
                "GEMINI_API_KEY is missing. Set your API key in backend/.env to enable AI Chat."
            )

        self._client = genai.Client(api_key=self.api_key)

    def _call_gemini(
        self,
        prompt: str,
        system_instruction: str,
        temperature: float,
    ) -> str:
        """Execute a single Gemini generation request and normalize non-empty text."""
        try:
            response = self._client.models.generate_content(
                model=self.model_name,
                contents=prompt,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    temperature=temperature,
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
                f"Failed to generate Gemini response: {exc}"
            ) from exc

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
        )

    def generate_general_answer(
        self,
        question: str,
        chat_history: Sequence[tuple[str, str]] = (),
    ) -> str:
        """Generate a helpful conversational answer for greetings and general queries."""
        history_section = _format_history(chat_history)
        prompt = f"{history_section}User:\n{question}"
        return self._call_gemini(
            prompt=prompt,
            system_instruction=GENERAL_SYSTEM_INSTRUCTION,
            temperature=0.6,
        )


def get_answer_generator() -> AnswerGeneratorProvider:
    """FastAPI dependency returning the configured Gemini answer generator."""
    return GeminiAnswerGenerator()
