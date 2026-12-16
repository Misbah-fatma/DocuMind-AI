import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.routes import document_routes, query_routes
from app.services import llm_service
from app.services.vector_service import RetrievedChunk

client = TestClient(app)  # no context manager: skips lifespan (no Mongo needed)
HEADERS = {"X-Internal-Key": "test-key"}
DOC_ID = "a" * 24
WS_ID = "b" * 24


@pytest.fixture
def stored(monkeypatch):
    calls = {}
    monkeypatch.setattr(document_routes.embedding_service, "embed_texts", lambda texts: [[0.0] * 384 for _ in texts])

    def fake_replace(document_id, workspace_id, chunks, embeddings):
        calls.update(document_id=document_id, workspace_id=workspace_id, chunks=chunks)
        return len(chunks)

    monkeypatch.setattr(document_routes.vector_service, "replace_document_chunks", fake_replace)
    return calls


def test_health_is_public():
    assert client.get("/health").json()["status"] == "ok"


def test_internal_key_required():
    assert client.post("/ai/query", json={}).status_code == 401
    assert client.post("/ai/query", json={}, headers={"X-Internal-Key": "wrong"}).status_code == 401


def test_process_document(stored, pdf_factory):
    files = {"file": ("paper.pdf", pdf_factory(["Hello world.", "Second page."]), "application/pdf")}
    data = {"documentId": DOC_ID, "workspaceId": WS_ID, "fileType": "pdf"}
    res = client.post("/ai/process-document", headers=HEADERS, data=data, files=files)

    assert res.status_code == 200, res.text
    assert res.json() == {"documentId": DOC_ID, "totalPages": 2, "totalChunks": 2}
    assert [c.page_number for c in stored["chunks"]] == [1, 2]


def test_process_scanned_pdf_returns_clear_error(stored, pdf_factory):
    files = {"file": ("scan.pdf", pdf_factory([""]), "application/pdf")}
    data = {"documentId": DOC_ID, "workspaceId": WS_ID, "fileType": "pdf"}
    res = client.post("/ai/process-document", headers=HEADERS, data=data, files=files)
    assert res.status_code == 422
    assert "No extractable text" in res.json()["detail"]


def test_process_rejects_bad_ids(stored):
    files = {"file": ("a.txt", b"hello", "text/plain")}
    data = {"documentId": "../etc", "workspaceId": WS_ID, "fileType": "txt"}
    assert client.post("/ai/process-document", headers=HEADERS, data=data, files=files).status_code == 422


def _query(**overrides):
    body = {"question": "What is the dataset?", "workspaceId": WS_ID, "documentIds": [DOC_ID], **overrides}
    return client.post("/ai/query", headers=HEADERS, json=body)


def test_query_without_relevant_chunks_says_not_found(monkeypatch):
    monkeypatch.setattr(query_routes.embedding_service, "embed_query", lambda q: [0.0] * 384)
    monkeypatch.setattr(query_routes.vector_service, "search", lambda *a: [])
    called = []
    monkeypatch.setattr(query_routes.llm_service, "generate_answer", lambda *a: called.append(1))

    res = _query()
    assert res.status_code == 200
    assert res.json() == {"answer": llm_service.NOT_FOUND_ANSWER, "sources": []}
    assert not called  # LLM not invoked when there is no context


def test_query_returns_only_cited_sources(monkeypatch):
    chunks = [
        RetrievedChunk("c" * 24, DOC_ID, 4, 0, "We use the ImageNet dataset.", 0.81),
        RetrievedChunk("d" * 24, DOC_ID, 9, 1, "Unrelated.", 0.7),
    ]
    seen = {}

    def fake_search(vector, workspace_id, document_ids):
        seen.update(workspace_id=workspace_id, document_ids=document_ids)
        return chunks

    monkeypatch.setattr(query_routes.embedding_service, "embed_query", lambda q: [0.0] * 384)
    monkeypatch.setattr(query_routes.vector_service, "search", fake_search)
    monkeypatch.setattr(query_routes, "_document_titles", lambda ids: {DOC_ID: "Paper"})
    monkeypatch.setattr(
        query_routes.llm_service,
        "generate_answer",
        lambda *a: llm_service.GeneratedAnswer("ImageNet [S1].", ["S1"]),
    )

    res = _query()
    body = res.json()
    assert body["answer"] == "ImageNet [S1]."
    assert [(s["sourceId"], s["pageNumber"]) for s in body["sources"]] == [("S1", 4)]
    assert seen == {"workspace_id": WS_ID, "document_ids": [DOC_ID]}


def test_query_validates_payload():
    assert _query(documentIds=[]).status_code == 422
    assert _query(question="").status_code == 422
    assert _query(workspaceId="nope").status_code == 422
