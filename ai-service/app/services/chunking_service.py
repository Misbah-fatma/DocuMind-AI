"""Split page text into overlapping chunks. Chunks never span pages, so citations stay exact."""

from __future__ import annotations

import re
from dataclasses import dataclass

from app.services.pdf_service import PageText

_SENTENCE_SPLIT = re.compile(r"(?<=[.!?])\s+(?=[A-Z0-9\"'(\[])|\n{2,}")


@dataclass
class Chunk:
    chunk_index: int
    page_number: int
    content: str


def _sentences(text: str) -> list[str]:
    return [s.strip() for s in _SENTENCE_SPLIT.split(text) if s and s.strip()]


def _split_long(sentence: str, size: int) -> list[str]:
    words = sentence.split()
    return [" ".join(words[i : i + size]) for i in range(0, len(words), size)]


def chunk_page(text: str, size: int, overlap: int) -> list[str]:
    """Greedy sentence packing up to `size` words, carrying ~`overlap` words of context forward."""
    if size <= 0:
        raise ValueError("size must be positive")
    overlap = max(0, min(overlap, size // 2))

    units: list[str] = []
    for sentence in _sentences(text):
        units.extend(_split_long(sentence, size) if len(sentence.split()) > size else [sentence])

    chunks: list[str] = []
    current: list[str] = []
    current_words = 0

    for unit in units:
        n = len(unit.split())
        if current and current_words + n > size:
            chunks.append(" ".join(current))
            # Start the next chunk with trailing sentences that fit in the overlap budget.
            carry: list[str] = []
            carry_words = 0
            for prev in reversed(current):
                w = len(prev.split())
                if carry_words + w > overlap:
                    break
                carry.insert(0, prev)
                carry_words += w
            current, current_words = carry, carry_words
        current.append(unit)
        current_words += n

    if current:
        tail = " ".join(current)
        # Avoid emitting a final chunk that is nothing but overlap from the previous one.
        if not chunks or not chunks[-1].endswith(tail):
            chunks.append(tail)
    return chunks


def chunk_pages(pages: list[PageText], size: int = 380, overlap: int = 60) -> list[Chunk]:
    chunks: list[Chunk] = []
    for page in pages:
        for content in chunk_page(page.text, size, overlap):
            chunks.append(Chunk(chunk_index=len(chunks), page_number=page.page_number, content=content))
    return chunks
