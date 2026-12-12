"""File validation and text extraction for PDF, DOCX, and Excel (.xlsx) documents."""

from dataclasses import dataclass
from io import BytesIO
from pathlib import Path

from docx import Document as DocxDocument
from fastapi import HTTPException, status
from openpyxl import load_workbook
from pypdf import PdfReader

ALLOWED_EXTENSIONS: dict[str, str] = {
    ".pdf": "pdf",
    ".docx": "docx",
    ".xlsx": "xlsx",
}

ALLOWED_MIME_TYPES: dict[str, set[str]] = {
    "pdf": {"application/pdf", "application/octet-stream", ""},
    "docx": {
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/octet-stream",
        "application/zip",
        "",
    },
    "xlsx": {
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "application/octet-stream",
        "application/zip",
        "",
    },
}


class DocumentExtractionError(Exception):
    """Raised when a document cannot be parsed or contains no extractable text."""


@dataclass(frozen=True)
class ExtractedPage:
    """Normalized extracted text unit preserving page number or Excel sheet name."""

    page_number: int
    content: str
    sheet_name: str | None = None


def validate_upload_file(
    filename: str | None,
    content_type: str | None,
    content: bytes,
    max_size_bytes: int,
) -> str:
    """Validate extension, size, MIME type, and file header signatures; returns file_type."""
    if not filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Filename missing hai. Valid PDF, DOCX, ya XLSX file select karein.",
        )

    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file format '{ext or 'unknown'}'. Sirf .pdf, .docx, aur .xlsx allowed hain.",
        )

    file_type = ALLOWED_EXTENSIONS[ext]

    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file khali hai (0 bytes).",
        )

    if len(content) > max_size_bytes:
        max_mb = max_size_bytes // (1024 * 1024)
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail=f"File size limit ({max_mb} MB) se zyada hai.",
        )

    normalized_mime = (content_type or "").split(";")[0].strip().lower()
    if normalized_mime not in ALLOWED_MIME_TYPES[file_type]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid MIME type '{normalized_mime}' for .{file_type} file.",
        )

    # Magic bytes check: PDF starts with %PDF-, DOCX/XLSX (Office Open XML) start with PK zip header.
    if file_type == "pdf" and not content.startswith(b"%PDF-"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File content valid PDF header (%PDF-) se match nahi karta.",
        )
    if file_type in {"docx", "xlsx"} and not content.startswith(b"PK\x03\x04"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File content valid .{file_type} archive signature se match nahi karta.",
        )

    return file_type


def _extract_pdf_pages(content: bytes) -> list[ExtractedPage]:
    """Extract text page-by-page from PDF bytes."""
    try:
        reader = PdfReader(BytesIO(content))
    except Exception as exc:
        raise DocumentExtractionError(f"PDF open karne mein error aaya: {exc}") from exc

    if reader.is_encrypted:
        raise DocumentExtractionError(
            "Password-protected PDF supported nahi hai. Unencrypted PDF upload karein."
        )

    pages: list[ExtractedPage] = []
    for idx, page in enumerate(reader.pages, start=1):
        text = (page.extract_text() or "").strip()
        if text:
            pages.append(ExtractedPage(page_number=idx, content=text))

    if not pages:
        raise DocumentExtractionError(
            "PDF mein selectable text nahi mila (scanned image PDFs bina OCR ke extract nahi hoti)."
        )
    return pages


def _extract_docx_pages(content: bytes) -> list[ExtractedPage]:
    """Extract paragraphs and tables from Word (.docx) bytes."""
    try:
        doc = DocxDocument(BytesIO(content))
    except Exception as exc:
        raise DocumentExtractionError(f"DOCX read karne mein error aaya: {exc}") from exc

    lines: list[str] = []
    for para in doc.paragraphs:
        text = para.text.strip()
        if text:
            lines.append(text)

    for table in doc.tables:
        for row in table.rows:
            cells = [cell.text.strip().replace("\n", " ") for cell in row.cells]
            row_text = " | ".join(cell for cell in cells if cell)
            if row_text:
                lines.append(row_text)

    full_text = "\n".join(lines).strip()
    if not full_text:
        raise DocumentExtractionError("DOCX file mein koi readable text nahi mila.")

    # Logical section/page grouping (~3000 chars per page) so large Word docs stay easy to preview & cite.
    chunk_size = 3000
    pages: list[ExtractedPage] = []
    current_lines: list[str] = []
    current_len = 0
    page_num = 1

    for line in lines:
        if current_lines and current_len + len(line) > chunk_size:
            pages.append(
                ExtractedPage(page_number=page_num, content="\n".join(current_lines))
            )
            page_num += 1
            current_lines = [line]
            current_len = len(line)
        else:
            current_lines.append(line)
            current_len += len(line) + 1

    if current_lines:
        pages.append(ExtractedPage(page_number=page_num, content="\n".join(current_lines)))

    return pages


def _extract_xlsx_pages(content: bytes) -> list[ExtractedPage]:
    """Extract readable sheet-by-sheet rows from Excel (.xlsx) bytes."""
    workbook = None
    try:
        workbook = load_workbook(BytesIO(content), read_only=True, data_only=True)
        pages: list[ExtractedPage] = []

        for idx, sheet_name in enumerate(workbook.sheetnames, start=1):
            sheet = workbook[sheet_name]
            row_lines: list[str] = []
            for row_idx, row in enumerate(sheet.iter_rows(values_only=True), start=1):
                cells = [str(cell).strip() for cell in row if cell is not None and str(cell).strip()]
                if cells:
                    row_lines.append(f"Row {row_idx}: " + " | ".join(cells))

            if row_lines:
                pages.append(
                    ExtractedPage(
                        page_number=idx,
                        sheet_name=sheet_name,
                        content="\n".join(row_lines),
                    )
                )

        if not pages:
            raise DocumentExtractionError("Excel workbook ki sabhi sheets khali hain.")
        return pages
    except DocumentExtractionError:
        raise
    except Exception as exc:
        raise DocumentExtractionError(f"Excel read karne mein error aaya: {exc}") from exc
    finally:
        if workbook is not None:
            workbook.close()


def extract_pages_from_bytes(file_type: str, content: bytes) -> list[ExtractedPage]:
    """Dispatch extraction cleanly based on validated file type."""
    if file_type == "pdf":
        return _extract_pdf_pages(content)
    if file_type == "docx":
        return _extract_docx_pages(content)
    if file_type == "xlsx":
        return _extract_xlsx_pages(content)
    raise DocumentExtractionError(f"Unsupported extraction format: {file_type}")
