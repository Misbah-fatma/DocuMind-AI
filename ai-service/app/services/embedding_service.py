"""Sentence-Transformers embeddings (normalised, so cosine similarity == dot product)."""

from __future__ import annotations

import logging
import threading

from app.config import get_settings

logger = logging.getLogger(__name__)

_model = None
_lock = threading.Lock()


def get_model():
    global _model
    if _model is None:
        with _lock:
            if _model is None:
                from sentence_transformers import SentenceTransformer

                name = get_settings().embedding_model
                logger.info("Loading embedding model %s", name)
                _model = SentenceTransformer(name)
                get_dim = getattr(_model, "get_embedding_dimension", None) or _model.get_sentence_embedding_dimension
                dim = get_dim()
                expected = get_settings().embedding_dim
                if dim != expected:
                    raise RuntimeError(
                        f"Embedding model produces {dim}-d vectors but EMBEDDING_DIM={expected}. "
                        "Update EMBEDDING_DIM and recreate the vector index."
                    )
    return _model


def embed_texts(texts: list[str], batch_size: int = 32) -> list[list[float]]:
    if not texts:
        return []
    vectors = get_model().encode(
        texts, batch_size=batch_size, normalize_embeddings=True, show_progress_bar=False
    )
    return [v.astype(float).tolist() for v in vectors]


def embed_query(text: str) -> list[float]:
    return embed_texts([text])[0]
