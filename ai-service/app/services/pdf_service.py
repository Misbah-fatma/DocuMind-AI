"""Text extraction for PDF, DOCX and TXT files, preserving page numbers."""

from __future__ import annotations

import io
import re
from dataclasses import dataclass, field

import pymupdf as fitz


class ExtractionError(Exception):
    """Raised with a user-facing message when a file cannot be processed."""


@dataclass
class PageText:
    page_number: int  # 1-indexed
    text: str


@dataclass
class ExtractedDocument:
    page_count: int
    pages: list[PageText] = field(default_factory=list)  # only pages that contain text


def _clean(text: str) -> str:
    text = text.replace("\x00", "")
    text = re.sub(r"-\n(?=[a-z])", "", text)  # re-join words hyphenated across lines
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def extract_pdf(data: bytes, max_pages: int) -> ExtractedDocument:
    try:
        doc = fitz.open(stream=data, filetype="pdf")
    except Exception as exc:  # PyMuPDF raises several error types for bad input
        raise ExtractionError("The PDF appears to be corrupted and could not be opened.") from exc

    with doc:
        if doc.needs_pass:
            raise ExtractionError("The PDF is password-protected. Remove the password and upload it again.")
        if doc.page_count == 0:
            raise ExtractionError("The PDF has no pages.")
        if doc.page_count > max_pages:
            raise ExtractionError(f"The PDF has {doc.page_count} pages; the limit is {max_pages}.")

        pages: list[PageText] = []
        try:
            for index, page in enumerate(doc):
                text = _clean(page.get_text("text", sort=True))
                if text:
                    pages.append(PageText(page_number=index + 1, text=text))
        except Exception as exc:
            raise ExtractionError("The PDF is damaged and its text could not be read.") from exc

        return ExtractedDocument(page_count=doc.page_count, pages=pages)


_PAGE_BREAK = re.compile(r'<w:br [^>]*w:type="page"|<w:lastRenderedPageBreak')


def extract_docx(data: bytes) -> ExtractedDocument:
    try:
        from docx import Document as DocxDocument

        document = DocxDocument(io.BytesIO(data))
    except Exception as exc:
        raise ExtractionError("The DOCX file appears to be corrupted and could not be opened.") from exc

    # DOCX has no fixed pages; we approximate them from explicit and last-rendered page breaks.
    page = 1
    buffers: dict[int, list[str]] = {}
    for paragraph in document.paragraphs:
        breaks = len(_PAGE_BREAK.findall(paragraph._p.xml))
        if paragraph.text.strip():
            buffers.setdefault(page, []).append(paragraph.text)
        page += breaks

    table_lines = []
    for table in document.tables:
        for row in table.rows:
            cells = [c.text.strip() for c in row.cells if c.text.strip()]
            if cells:
                table_lines.append(" | ".join(dict.fromkeys(cells)))
    if table_lines:
        buffers.setdefault(page, []).append("\n".join(table_lines))

    pages = [PageText(n, _clean("\n".join(parts))) for n, parts in sorted(buffers.items())]
    pages = [p for p in pages if p.text]
    return ExtractedDocument(page_count=max(page, 1), pages=pages)


def extract_txt(data: bytes) -> ExtractedDocument:
    for encoding in ("utf-8-sig", "utf-16", "latin-1"):
        try:
            text = data.decode(encoding)
            break
        except UnicodeDecodeError:
            continue
    # Form feeds are the conventional page separator in plain text.
    raw_pages = text.split("\f")
    pages = [PageText(i + 1, _clean(t)) for i, t in enumerate(raw_pages)]
    pages = [p for p in pages if p.text]
    return ExtractedDocument(page_count=len(raw_pages), pages=pages)


def extract_pages(data: bytes, file_type: str, max_pages: int = 2000) -> ExtractedDocument:
    if not data:
        raise ExtractionError("The file is empty.")

    if file_type == "pdf":
        result = extract_pdf(data, max_pages)
    elif file_type == "docx":
        result = extract_docx(data)
    elif file_type == "txt":
        result = extract_txt(data)
    else:
        raise ExtractionError(f"Unsupported file type: {file_type}")

    if not result.pages:
        if file_type == "pdf":
            raise ExtractionError(
                "No extractable text found. The PDF may be scanned or image-only; OCR is not supported yet."
            )
        raise ExtractionError("No text found in the document.")
    return result
