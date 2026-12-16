import logging
import re
from typing import Literal

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status

from app.config import get_settings
from app.schemas import DeleteDocumentResponse, ProcessDocumentResponse
from app.security import require_internal_key
from app.services import embedding_service, vector_service
from app.services.chunking_service import chunk_pages
from app.services.pdf_service import ExtractionError, extract_pages

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/ai", tags=["documents"], dependencies=[Depends(require_internal_key)])

_OBJECT_ID = re.compile(r"^[a-fA-F0-9]{24}$")


def _check_id(value: str, name: str) -> str:
    if not _OBJECT_ID.match(value):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, detail=f"Invalid {name}")
    return value


# Sync handlers run in FastAPI's threadpool, so CPU-heavy embedding doesn't block the event loop.
@router.post("/process-document", response_model=ProcessDocumentResponse)
def process_document(
    documentId: str = Form(...),
    workspaceId: str = Form(...),
    fileType: Literal["pdf", "docx", "txt"] = Form(...),
    file: UploadFile = File(...),
) -> ProcessDocumentResponse:
    settings = get_settings()
    _check_id(documentId, "documentId")
    _check_id(workspaceId, "workspaceId")

    data = file.file.read(settings.max_file_size_mb * 1024 * 1024 + 1)
    if len(data) > settings.max_file_size_mb * 1024 * 1024:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, detail="File is too large")

    try:
        extracted = extract_pages(data, fileType, settings.max_pages)
    except ExtractionError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(exc)) from exc

    chunks = chunk_pages(extracted.pages, settings.chunk_size_words, settings.chunk_overlap_words)
    if not chunks:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, detail="No text could be extracted from the document.")

    try:
        embeddings = embedding_service.embed_texts([c.content for c in chunks])
    except Exception as exc:
        logger.exception("Embedding failed for %s", documentId)
        raise HTTPException(status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to generate embeddings") from exc

    stored = vector_service.replace_document_chunks(documentId, workspaceId, chunks, embeddings)
    logger.info("Processed document %s: %d pages, %d chunks", documentId, extracted.page_count, stored)
    return ProcessDocumentResponse(documentId=documentId, totalPages=extracted.page_count, totalChunks=stored)


@router.delete("/documents/{document_id}", response_model=DeleteDocumentResponse)
def delete_document(document_id: str) -> DeleteDocumentResponse:
    _check_id(document_id, "document id")
    deleted = vector_service.delete_document_chunks(document_id)
    return DeleteDocumentResponse(documentId=document_id, deleted=deleted)
