from pydantic import BaseModel


class ProcessDocumentResponse(BaseModel):
    documentId: str
    totalPages: int
    totalChunks: int


class DeleteDocumentResponse(BaseModel):
    documentId: str
    deleted: int
