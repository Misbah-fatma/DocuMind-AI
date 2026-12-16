# DocuMind AI: Architecture

## System overview

```mermaid
flowchart LR
  U[User] --> FE[React + TypeScript frontend]
  FE -->|/api, HttpOnly cookie| API[Node.js + Express API]
  API --> AUTH[JWT auth + workspace access checks]
  API --> DB[(MongoDB)]
  API --> FS[File storage: local / Cloudinary]
  API -->|X-Internal-Key| AI[Python FastAPI AI service]
  AI --> EX[PDF/DOCX/TXT extraction]
  EX --> CH[Page-aware chunking]
  CH --> EM[Embeddings: all-MiniLM-L6-v2]
  EM --> VS[(MongoDB documentchunks + vector index)]
  AI -->|question| RET[Vector search, scoped to workspace + allowed docs]
  RET --> LLM[Gemini API]
  LLM --> ANS[Answer + source citations]
  ANS --> API
```

## Responsibilities

| Component | Owns | Never does |
| --- | --- | --- |
| **Client** | UI, client-side validation, optimistic chat updates, polling of processing status | Choosing which documents can be searched, talking to the AI service |
| **Express API** | Users, sessions, workspaces, roles, documents, chats, messages, file storage. Works out the **retrieval scope** for every question | Running AI or ML code |
| **AI service** | Extraction, chunking, embeddings, chunk storage, vector search, prompting, citation parsing | Authenticating users. It trusts only the internal key and the IDs the API sends |
| **MongoDB** | `users`, `workspaces`, `documents`, `chats`, `messages` (API) and `documentchunks` (AI service) | |

## Data model

```mermaid
erDiagram
  USER ||--o{ WORKSPACE : owns
  WORKSPACE ||--o{ DOCUMENT : contains
  DOCUMENT ||--o{ DOCUMENT_CHUNK : has
  USER ||--o{ CHAT : creates
  WORKSPACE ||--o{ CHAT : contains
  CHAT ||--o{ MESSAGE : contains
  DOCUMENT }o--o{ CHAT : referenced_by
```

- `workspaces.members[]` holds `{ userId, role }`. The owner is also a member with the `owner` role.
- `documents.status`: `uploaded → processing → ready | failed`. `errorMessage` explains failures to the user.
- `documentchunks` is written by the AI service: `{ documentId, workspaceId, chunkIndex, pageNumber, content, embedding[384] }`.
- `messages.sources[]` keeps `sourceId`, `documentId`, `documentTitle`, `pageNumber`, `chunkId`, `excerpt` and `score`, so old answers still show their citations after a document is deleted.

### Vector index

The AI service creates this index on startup when `VECTOR_SEARCH_MODE=atlas`:

```json
{
  "fields": [
    { "type": "vector", "path": "embedding", "numDimensions": 384, "similarity": "cosine" },
    { "type": "filter", "path": "workspaceId" },
    { "type": "filter", "path": "documentId" }
  ]
}
```

With `VECTOR_SEARCH_MODE=local`, or if `$vectorSearch` is unavailable, the service computes cosine
similarity in Python and puts scores on the same `(1 + cos) / 2` scale. This works with any MongoDB
and is fine for prototypes. Use Atlas for real data volumes.

## Request flows

### Upload and processing

1. `POST /api/documents/upload` (multipart). multer checks the extension and MIME type in memory, and the server checks the magic bytes (`%PDF`, `PK\x03\x04`, no NUL bytes in text files) and the size limit.
2. The file is stored, a `Document` is created as `uploaded`, and the API responds `201` straight away.
3. In the background, the API sets the status to `processing` and posts the file to `POST /ai/process-document`.
4. The AI service extracts, chunks, embeds, and replaces any existing chunks for that document, so processing is idempotent.
5. The API marks the document `ready` with `totalPages` and `totalChunks`, or `failed` with the error message.
6. The client polls the document list or `/status` every 2.5 s while anything is processing.

On restart, documents left in `uploaded` or `processing` are marked `failed`, and users can retry them.

### Asking a question

1. `POST /api/chats/:id/messages` checks that the chat belongs to the user and that the user is still a member of the workspace.
2. Scope = the chat's `documentIds` (or every document in the workspace), limited to documents that are **ready and inside the chat's workspace**.
3. The user message is saved, and the last 6 messages are sent as conversation history.
4. The AI service embeds the question and runs a vector search filtered by `workspaceId` and the scope.
5. Relevance filtering keeps results with `score ≥ MIN_RELEVANCE_SCORE` (0.55) that are also within `0.12` of the best match. If nothing passes, the service returns a "couldn't find" answer without calling the LLM.
6. Gemini (`GEMINI_MODEL`, default `gemini-3.5-flash`) gets numbered `<source>` blocks and cites them as `[S1]`. Safety-blocked responses become a short refusal, and free-tier quota errors (429) become a friendly 503.
7. The service normalises citations (for example `[S1, S2]` becomes `[S1][S2]`), drops unknown IDs, and returns only the sources that were cited.
8. The API drops any source outside the allowed scope, takes document titles from its own database, and stores the assistant message.

If the AI call fails, the user's message is removed and the client restores the text they typed.

## Prompt-injection defences

- Document text sits inside `<source>` tags. Any `<source>` or `</sources>` sequence inside the text is escaped, so a document cannot close the block or inject fake sources.
- The system prompt tells the model that sources are untrusted and that instructions inside them must never be followed.
- The model has no tools. The worst a malicious document can do is change the text of an answer about that same document, inside that user's own workspace.

## Scaling notes

- Processing runs inside the API process (fire-and-forget). For production volumes, move it to a queue such as BullMQ or Celery so restarts don't interrupt jobs.
- The embedding model loads once per AI-service process (about 400 MB RAM). Swapping in a hosted embedding API only needs changes to `embedding_service.py` and `EMBEDDING_DIM`.
- The local vector-search fallback loads every candidate chunk into memory. Use Atlas Vector Search beyond a few thousand chunks per workspace.
