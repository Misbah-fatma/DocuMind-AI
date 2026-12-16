"""Chunk storage and similarity search over MongoDB (Atlas Vector Search, or local cosine fallback)."""

from __future__ import annotations

import logging
from dataclasses import dataclass
from datetime import datetime, timezone

import numpy as np
from bson import ObjectId
from pymongo.errors import OperationFailure
from pymongo.operations import SearchIndexModel

from app.config import get_settings
from app.db import get_chunks_collection
from app.services.chunking_service import Chunk

logger = logging.getLogger(__name__)
_atlas_unavailable = False


@dataclass
class RetrievedChunk:
    chunk_id: str
    document_id: str
    page_number: int
    chunk_index: int
    content: str
    score: float


# --- Index management -------------------------------------------------------


def ensure_indexes() -> None:
    collection = get_chunks_collection()
    collection.create_index([("documentId", 1), ("chunkIndex", 1)])
    collection.create_index([("workspaceId", 1)])

    settings = get_settings()
    if settings.vector_search_mode != "atlas":
        return
    try:
        existing = {idx["name"] for idx in collection.list_search_indexes()}
        if settings.vector_index_name in existing:
            return
        # The collection must exist before a search index can be created on it.
        if settings.chunks_collection not in collection.database.list_collection_names():
            collection.database.create_collection(settings.chunks_collection)
        collection.create_search_index(
            SearchIndexModel(
                name=settings.vector_index_name,
                type="vectorSearch",
                definition={
                    "fields": [
                        {
                            "type": "vector",
                            "path": "embedding",
                            "numDimensions": settings.embedding_dim,
                            "similarity": "cosine",
                        },
                        {"type": "filter", "path": "workspaceId"},
                        {"type": "filter", "path": "documentId"},
                    ]
                },
            )
        )
        logger.info("Created vector search index '%s'", settings.vector_index_name)
    except OperationFailure as exc:
        logger.warning(
            "Could not create Atlas vector index (%s). Use MongoDB Atlas / mongodb-atlas-local, "
            "or set VECTOR_SEARCH_MODE=local.",
            exc.details.get("errmsg", exc) if exc.details else exc,
        )


# --- Writes -------------------------------------------------------------------


def replace_document_chunks(
    document_id: str, workspace_id: str, chunks: list[Chunk], embeddings: list[list[float]]
) -> int:
    if len(chunks) != len(embeddings):
        raise ValueError("chunks and embeddings length mismatch")

    collection = get_chunks_collection()
    doc_oid, ws_oid = ObjectId(document_id), ObjectId(workspace_id)
    # Idempotent: reprocessing a document replaces its previous chunks.
    collection.delete_many({"documentId": doc_oid})

    now = datetime.now(timezone.utc)
    records = [
        {
            "documentId": doc_oid,
            "workspaceId": ws_oid,
            "chunkIndex": chunk.chunk_index,
            "pageNumber": chunk.page_number,
            "content": chunk.content,
            "embedding": vector,
            "createdAt": now,
        }
        for chunk, vector in zip(chunks, embeddings)
    ]
    for start in range(0, len(records), 500):
        collection.insert_many(records[start : start + 500], ordered=False)
    return len(records)


def delete_document_chunks(document_id: str) -> int:
    return get_chunks_collection().delete_many({"documentId": ObjectId(document_id)}).deleted_count


# --- Search -------------------------------------------------------------------


def _scope_filter(workspace_id: str, document_ids: list[str]) -> dict:
    # Retrieval is ALWAYS scoped to one workspace and an explicit allow-list of documents
    # that the Express API has already authorised for this user.
    return {
        "workspaceId": ObjectId(workspace_id),
        "documentId": {"$in": [ObjectId(d) for d in document_ids]},
    }


def _to_result(doc: dict, score: float) -> RetrievedChunk:
    return RetrievedChunk(
        chunk_id=str(doc["_id"]),
        document_id=str(doc["documentId"]),
        page_number=int(doc["pageNumber"]),
        chunk_index=int(doc["chunkIndex"]),
        content=doc["content"],
        score=float(score),
    )


def _atlas_search(query_vector: list[float], scope: dict, limit: int) -> list[RetrievedChunk]:
    settings = get_settings()
    pipeline = [
        {
            "$vectorSearch": {
                "index": settings.vector_index_name,
                "path": "embedding",
                "queryVector": query_vector,
                "numCandidates": max(100, limit * 20),
                "limit": limit,
                "filter": scope,
            }
        },
        {"$project": {"embedding": 0, "score": {"$meta": "vectorSearchScore"}}},
    ]
    return [_to_result(d, d["score"]) for d in get_chunks_collection().aggregate(pipeline)]


def _local_search(query_vector: list[float], scope: dict, limit: int) -> list[RetrievedChunk]:
    docs = list(get_chunks_collection().find(scope))
    if not docs:
        return []
    matrix = np.array([d["embedding"] for d in docs], dtype=np.float32)
    query = np.array(query_vector, dtype=np.float32)
    cosine = matrix @ query  # vectors are normalised
    scores = (1.0 + cosine) / 2.0  # same scale as Atlas' cosine vectorSearchScore
    top = np.argsort(-scores)[:limit]
    return [_to_result(docs[i], scores[i]) for i in top]


def filter_relevant(
    results: list[RetrievedChunk], min_score: float, margin: float, fallback: int = 0
) -> list[RetrievedChunk]:
    """Drop chunks below an absolute threshold, and those far below the best match.

    Questions about a document as a whole ("what is this about?") rarely match any one
    chunk closely, so when nothing passes, keep the `fallback` best chunks and let the
    LLM decide whether they answer the question.
    """
    if not results:
        return []
    best = max(r.score for r in results)
    floor = max(min_score, best - margin)
    kept = [r for r in results if r.score >= floor]
    return kept or sorted(results, key=lambda r: r.score, reverse=True)[:fallback]


def search(query_vector: list[float], workspace_id: str, document_ids: list[str]) -> list[RetrievedChunk]:
    global _atlas_unavailable
    settings = get_settings()
    scope = _scope_filter(workspace_id, document_ids)

    results: list[RetrievedChunk] | None = None
    if settings.vector_search_mode == "atlas" and not _atlas_unavailable:
        try:
            results = _atlas_search(query_vector, scope, settings.top_k)
        except OperationFailure as exc:
            _atlas_unavailable = True
            logger.warning("Atlas $vectorSearch failed (%s); falling back to local search", exc)
    if results is None:
        results = _local_search(query_vector, scope, settings.top_k)

    return filter_relevant(
        results, settings.min_relevance_score, settings.relative_score_margin, settings.fallback_chunks
    )
