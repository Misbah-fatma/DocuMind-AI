from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException

from app.db import get_chunks_collection
from app.schemas import QueryRequest, QueryResponse, SourceOut
from app.security import require_internal_key
from app.services import embedding_service, llm_service, vector_service

router = APIRouter(prefix="/ai", tags=["query"], dependencies=[Depends(require_internal_key)])


def _document_titles(document_ids: list[str]) -> dict[str, str]:
    # Titles live in the "documents" collection owned by the Express API.
    collection = get_chunks_collection().database["documents"]
    cursor = collection.find({"_id": {"$in": [ObjectId(d) for d in document_ids]}}, {"title": 1})
    return {str(d["_id"]): d.get("title", "Untitled document") for d in cursor}


@router.post("/query", response_model=QueryResponse)
def query(body: QueryRequest) -> QueryResponse:
    query_vector = embedding_service.embed_query(body.question)
    chunks = vector_service.search(query_vector, body.workspaceId, body.documentIds)

    # Nothing relevant enough was retrieved: answer honestly without calling the LLM.
    if not chunks:
        return QueryResponse(answer=llm_service.NOT_FOUND_ANSWER, sources=[])

    titles = _document_titles(list({c.document_id for c in chunks}))
    try:
        result = llm_service.generate_answer(
            body.question, chunks, titles, [m.model_dump() for m in body.history]
        )
    except llm_service.LLMError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc

    by_id = {f"S{i}": chunk for i, chunk in enumerate(chunks, start=1)}
    sources = [
        SourceOut(
            sourceId=sid,
            documentId=by_id[sid].document_id,
            chunkId=by_id[sid].chunk_id,
            pageNumber=by_id[sid].page_number,
            excerpt=by_id[sid].content,
            score=round(by_id[sid].score, 4),
        )
        for sid in result.cited_ids
    ]
    return QueryResponse(answer=result.answer, sources=sources)
