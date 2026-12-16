from functools import lru_cache
from typing import Literal

from pydantic import AliasChoices, Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # --- Infrastructure -----------------------------------------------------
    mongo_uri: str = "mongodb://localhost:27017/documind?directConnection=true"
    mongo_db: str | None = None  # defaults to the database named in MONGO_URI
    chunks_collection: str = "documentchunks"

    # Shared secret the Express API sends as X-Internal-Key.
    internal_api_key: str = Field(default="", validation_alias=AliasChoices("AI_SERVICE_KEY", "INTERNAL_API_KEY"))

    # --- LLM (Google Gemini, free tier) ---------------------------------------
    # Free key: https://aistudio.google.com/apikey
    gemini_api_key: str | None = Field(
        default=None, validation_alias=AliasChoices("GEMINI_API_KEY", "GOOGLE_API_KEY", "LLM_API_KEY")
    )
    # Run `python -m app.list_models` to see the exact models your key can use.
    llm_model: str = Field(default="gemini-3.5-flash", validation_alias=AliasChoices("GEMINI_MODEL", "LLM_MODEL"))
    # Used when the main model is overloaded (503) or out of free quota (429). Empty = no fallback.
    llm_fallback_model: str | None = Field(
        default="gemini-3.5-flash-lite", validation_alias=AliasChoices("GEMINI_FALLBACK_MODEL", "LLM_FALLBACK_MODEL")
    )
    llm_max_tokens: int = 8192

    # --- Embeddings & retrieval ----------------------------------------------
    embedding_model: str = "sentence-transformers/all-MiniLM-L6-v2"
    embedding_dim: int = 384
    preload_embedding_model: bool = True

    # atlas: MongoDB Atlas Vector Search ($vectorSearch). local: cosine similarity in Python.
    vector_search_mode: Literal["atlas", "local"] = "atlas"
    vector_index_name: str = "chunk_vector_index"

    chunk_size_words: int = 380  # ~500 tokens
    chunk_overlap_words: int = 60
    top_k: int = 6
    # Scores are normalised to Atlas' cosine scale: (1 + cosine) / 2, in [0, 1].
    min_relevance_score: float = 0.55
    # Drop chunks scoring far below the best match (filters irrelevant tail results).
    relative_score_margin: float = 0.12
    # Chunks sent to the LLM when none pass the threshold (0 = answer "not found" without the LLM).
    fallback_chunks: int = 3

    max_file_size_mb: int = 50
    max_pages: int = 2000


@lru_cache
def get_settings() -> Settings:
    return Settings()
