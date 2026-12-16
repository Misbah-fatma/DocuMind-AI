import logging
import threading
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.config import get_settings
from app.routes import document_routes, query_routes
from app.services import embedding_service, vector_service

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s [%(name)s] %(message)s")
logger = logging.getLogger("documind.ai")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    try:
        vector_service.ensure_indexes()
    except Exception as exc:  # don't crash the service if Mongo is briefly unavailable
        logger.warning("Index setup skipped: %s", exc)

    if settings.preload_embedding_model:
        # Warm the model in the background so the first upload isn't slow.
        threading.Thread(target=embedding_service.get_model, daemon=True).start()
    yield


app = FastAPI(
    title="DocuMind AI Service",
    version="1.0.0",
    description="Document processing (extract → chunk → embed → store) and RAG question answering.",
    lifespan=lifespan,
)

app.include_router(document_routes.router)
app.include_router(query_routes.router)


@app.get("/health", tags=["health"])
def health() -> dict:
    settings = get_settings()
    return {
        "status": "ok",
        "vectorSearchMode": settings.vector_search_mode,
        "embeddingModel": settings.embedding_model,
        "llmModel": settings.llm_model,
    }
