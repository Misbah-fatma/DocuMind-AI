# DocuMind AI: API documentation

Interactive docs (Swagger UI): **`http://localhost:5001/api/docs`**. The OpenAPI JSON is at `/api/openapi.json`.

- Base URL: `/api`
- Authentication: the HttpOnly cookie `documind_token`, set by register and login. Send requests with credentials.
- Errors use the shape `{ "message": string, "details"?: [{ "path", "message" }] }`.
- A resource you cannot access returns **404**, not 403, so other tenants' IDs are never confirmed. **403** means you are a member but your role is too low.

## Authentication

| Method | Endpoint | Body | Notes |
| --- | --- | --- | --- |
| POST | `/auth/register` | `{ name, email, password }` | Password ≥ 8 characters. Creates a personal workspace. `409` if the email already exists |
| POST | `/auth/login` | `{ email, password }` | `401 Invalid email or password` |
| POST | `/auth/logout` | none | Clears the cookie |
| GET | `/auth/me` | none | Current user |
| PATCH | `/users/me` | `{ name?, avatar? }` | `avatar` must be an http(s) URL or `""` |
| PATCH | `/users/me/password` | `{ currentPassword, newPassword }` | Signs out other sessions |

## Workspaces

| Method | Endpoint | Role | Description |
| --- | --- | --- | --- |
| POST | `/workspaces` | any | Create a workspace. `{ name }` |
| GET | `/workspaces` | member | List your workspaces, each with your `role` and a `memberCount` |
| GET | `/workspaces/:id` | member | Details, including `members[{ user, role }]` |
| PATCH | `/workspaces/:id` | owner/admin | Rename. `{ name }` |
| DELETE | `/workspaces/:id` | owner | Deletes all documents, vectors, files and chats. Not allowed for your last workspace |
| GET | `/workspaces/:id/stats` | member | Document counts, pages, storage, your chats and questions |
| POST | `/workspaces/:id/members` | owner/admin | `{ email, role: "member" \| "admin" }`. Only the owner can add admins |
| PATCH | `/workspaces/:id/members/:userId` | owner | `{ role }` |
| DELETE | `/workspaces/:id/members/:userId` | see notes | Owner removes anyone except the owner. An admin removes members. Anyone can remove themselves to leave |

## Documents

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/documents/upload` | multipart `file` + `workspaceId` (+ optional `title`). PDF, DOCX or TXT up to `MAX_FILE_SIZE_MB`. Returns `201 { document }` with status `uploaded`. Rate limited |
| GET | `/documents?workspaceId=&search=&status=` | List, newest first |
| GET | `/documents/:id` | Details |
| GET | `/documents/:id/status` | `{ status, totalPages, totalChunks, errorMessage }` |
| GET | `/documents/:id/file` | The original file (shown inline for PDF and TXT, downloaded for DOCX) |
| POST | `/documents/:id/reprocess` | Retry a failed document. `202` |
| DELETE | `/documents/:id` | The uploader or an owner/admin. Deletes the file, the chunks and vectors, and the document's references in chats |

Upload errors: `400` for an unsupported type, a mismatch between content and extension, or an empty file. `413` for a file that is too large. `429` when rate limited.

## Chats

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/chats` | `{ workspaceId, documentIds?: [], title? }`. Empty `documentIds` means all ready documents in the workspace |
| GET | `/chats?workspaceId=&search=` | Your chats, most recently updated first |
| GET | `/chats/:id` | Chat, with `documentIds` populated (`title`, `status`) |
| PATCH | `/chats/:id` | Rename. `{ title }` |
| DELETE | `/chats/:id` | Deletes the chat and its messages |
| GET | `/chats/:id/messages` | Messages, oldest first |
| POST | `/chats/:id/messages` | Ask a question. `{ content }` (1–2000 characters) |

### Ask a question: example

```http
POST /api/chats/6650.../messages
Content-Type: application/json

{ "content": "Which dataset was used?" }
```

```json
{
  "userMessage": { "_id": "…", "role": "user", "content": "Which dataset was used?" },
  "assistantMessage": {
    "_id": "…",
    "role": "assistant",
    "content": "The study uses the **NaturalQuestions** dataset, sampling 5,000 questions [S1].",
    "sources": [
      {
        "sourceId": "S1",
        "documentId": "…",
        "documentTitle": "Research Paper",
        "pageNumber": 2,
        "chunkId": "…",
        "excerpt": "Methodology. We evaluated three retrieval strategies on the NaturalQuestions dataset…",
        "score": 0.671
      }
    ]
  },
  "chat": { "_id": "…", "title": "Which dataset was used?" }
}
```

`[S1]` markers in `content` match `sources[].sourceId`.
Errors: `400` when no documents are ready, `429` when rate limited (15 questions a minute per user), `502` when the AI service fails.

## AI service (internal)

These endpoints are called only by the Express API. Every `/ai/*` request needs the `X-Internal-Key` header. The FastAPI docs are at `http://localhost:8000/docs`.

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/ai/process-document` | multipart `file`, `documentId`, `workspaceId`, `fileType`. Returns `{ documentId, totalPages, totalChunks }`. `422` with a readable `detail` for scanned, corrupted or password-protected files |
| POST | `/ai/query` | `{ question, workspaceId, documentIds[], history[] }`. Returns `{ answer, sources[] }` |
| DELETE | `/ai/documents/:id` | Removes all chunks and vectors for the document. Returns `{ deleted }` |
| GET | `/health` | Public. Returns `{ status, vectorSearchMode, embeddingModel, llmModel }` |
