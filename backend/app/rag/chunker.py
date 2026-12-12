"""Page-aware recursive text chunking preserving citation metadata."""

from dataclasses import dataclass
from typing import Any, Sequence

from langchain_text_splitters import RecursiveCharacterTextSplitter

from app.rag.cleaner import clean_extracted_text


@dataclass(frozen=True)
class TextChunk:
    """Normalized text chunk paired with page/sheet metadata for source citations."""

    chunk_index: int
    page_number: int
    sheet_name: str | None
    content: str
    char_count: int
    metadata: dict[str, Any]


def chunk_document_pages(
    pages: Sequence[Any],
    chunk_size: int = 900,
    chunk_overlap: int = 150,
) -> list[TextChunk]:
    """Clean and split extracted DocumentPage objects into overlapping chunks."""
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=chunk_size,
        chunk_overlap=chunk_overlap,
        separators=["\n\n", "\n", ". ", " ", ""],
        length_function=len,
    )

    chunks: list[TextChunk] = []
    chunk_idx = 0

    for page in pages:
        cleaned = clean_extracted_text(getattr(page, "content", ""))
        if not cleaned:
            continue

        page_num = int(getattr(page, "page_number", 1))
        sheet_name = getattr(page, "sheet_name", None)
        pieces = splitter.split_text(cleaned)

        for piece in pieces:
            trimmed = piece.strip()
            if not trimmed:
                continue
            metadata: dict[str, Any] = {
                "page_number": page_num,
                "chunk_index": chunk_idx,
            }
            if sheet_name:
                metadata["sheet_name"] = sheet_name

            chunks.append(
                TextChunk(
                    chunk_index=chunk_idx,
                    page_number=page_num,
                    sheet_name=sheet_name,
                    content=trimmed,
                    char_count=len(trimmed),
                    metadata=metadata,
                )
            )
            chunk_idx += 1

    return chunks
