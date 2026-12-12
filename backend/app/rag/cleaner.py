"""Text normalization utilities before semantic chunking and embedding generation."""

import re

_HYPHEN_BREAK_RE = re.compile(r"(\w)-\s*\n\s*(\w)")
_MULTI_SPACE_RE = re.compile(r"[ \t\u00a0]+")
_MULTI_NEWLINE_RE = re.compile(r"\n{3,}")
_CONTROL_CHARS_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")


def clean_extracted_text(raw_text: str) -> str:
    """Clean noisy whitespace, control characters, and broken line-wrap hyphens."""
    if not raw_text:
        return ""

    text = _CONTROL_CHARS_RE.sub("", raw_text)
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    # PDF line-break hyphens (e.g., "enter-\nprise" -> "enterprise")
    text = _HYPHEN_BREAK_RE.sub(r"\1\2", text)

    cleaned_lines = [
        _MULTI_SPACE_RE.sub(" ", line).strip()
        for line in text.split("\n")
    ]
    joined = "\n".join(cleaned_lines)
    joined = _MULTI_NEWLINE_RE.sub("\n\n", joined)
    return joined.strip()
