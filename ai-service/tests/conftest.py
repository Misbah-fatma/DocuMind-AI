import os
import sys
from pathlib import Path

import pymupdf as fitz
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

os.environ["AI_SERVICE_KEY"] = "test-key"
os.environ["PRELOAD_EMBEDDING_MODEL"] = "false"
os.environ["VECTOR_SEARCH_MODE"] = "local"

from app.config import get_settings  # noqa: E402

get_settings.cache_clear()


def make_pdf(pages: list[str]) -> bytes:
    doc = fitz.open()
    for text in pages:
        page = doc.new_page()
        if text:
            page.insert_textbox(fitz.Rect(50, 50, 550, 800), text, fontsize=11)
    data = doc.tobytes()
    doc.close()
    return data


@pytest.fixture
def pdf_factory():
    return make_pdf
