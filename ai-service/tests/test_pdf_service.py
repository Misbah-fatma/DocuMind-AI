import io

import pytest
from docx import Document as DocxDocument
from docx.enum.text import WD_BREAK

from app.services.pdf_service import ExtractionError, extract_pages


def test_extracts_text_with_page_numbers(pdf_factory):
    data = pdf_factory(["Introduction to the study.", "", "The dataset is described here."])
    result = extract_pages(data, "pdf")

    assert result.page_count == 3
    assert [p.page_number for p in result.pages] == [1, 3]  # empty page 2 skipped, numbering preserved
    assert "dataset" in result.pages[1].text


def test_scanned_pdf_without_text_is_rejected(pdf_factory):
    data = pdf_factory(["", ""])
    with pytest.raises(ExtractionError, match="No extractable text"):
        extract_pages(data, "pdf")


def test_corrupted_pdf_is_rejected():
    with pytest.raises(ExtractionError, match="corrupted"):
        extract_pages(b"%PDF-1.4 this is not really a pdf", "pdf")


def test_empty_file_is_rejected():
    with pytest.raises(ExtractionError, match="empty"):
        extract_pages(b"", "pdf")


def test_txt_uses_form_feeds_as_pages():
    result = extract_pages("Page one text.\fPage two text.".encode(), "txt")
    assert [(p.page_number, p.text) for p in result.pages] == [(1, "Page one text."), (2, "Page two text.")]


def test_docx_page_breaks_are_tracked():
    doc = DocxDocument()
    doc.add_paragraph("First page content.")
    doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)
    doc.add_paragraph("Second page content.")
    buffer = io.BytesIO()
    doc.save(buffer)

    result = extract_pages(buffer.getvalue(), "docx")
    assert [(p.page_number, p.text) for p in result.pages] == [
        (1, "First page content."),
        (2, "Second page content."),
    ]


def test_unsupported_type():
    with pytest.raises(ExtractionError, match="Unsupported"):
        extract_pages(b"abc", "xlsx")
