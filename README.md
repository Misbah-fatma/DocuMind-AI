# DocuMind AI

AI-powered document intelligence SaaS using RAG.

## Overview

Upload documents and ask questions using AI-generated answers with source citations.
DocuMind extracts the text from your PDFs, Word documents and text files, splits it into
page-aware chunks, embeds them for semantic search, and answers questions with Google Gemini (free tier),
citing the exact document and page behind every claim.

## Features

- **Authentication**: register, log in and log out with JWTs in HttpOnly cookies. Changing your password signs out your other sessions.
- **PDF / DOCX / TXT upload**: drag and drop, per-file progress, type, size and magic-byte validation.
- **Document processing**: PyMuPDF extraction that keeps page numbers, sentence-aware overlapping chunks, and Sentence-Transformers embeddings.
- **Retrieval-Augmented Generation**: MongoDB Atlas Vector Search, or a local cosine fallback, plus relevance filtering.
- **AI chat with citations**: inline `[1]` chips that expand to the source excerpt and link to the cited page in the PDF preview.
- **Chat history**: search, rename and delete past chats.
- **Workspace management**: multiple workspaces, member invites, and owner / admin / member roles.
- **Document search**: filter by title and status. Status updates arrive live while documents process.
- **Security**: ownership checks on every request, rate limiting, input validation (zod / pydantic), and prompt-injection-aware prompting.
- **Swagger API docs** at `/api/docs`.

## Tech Stack

React, TypeScript, Node.js, Express, MongoDB,
Python, FastAPI, Embeddings, Vector Search

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, shadcn/ui-style components (Radix) |
| State / data | Redux Toolkit (session, workspace, UI), TanStack Query + Axios (server data) |
| Forms | react-hook-form + zod |
| Backend | Node.js, Express 5, Mongoose, zod, multer, helmet, express-rate-limit, Swagger UI |
| AI service | Python, FastAPI, PyMuPDF, python-docx, sentence-transformers (`all-MiniLM-L6-v2`) |
| LLM | Google Gemini (`gemini-3.5-flash`, free tier) via the `google-genai` SDK |
| Database / vectors | MongoDB + Atlas Vector Search |
| Storage | Local disk (dev) or Cloudinary |
| Testing | Vitest + Supertest + mongodb-memory-server (API), Vitest + React Testing Library (client), pytest (AI) |

## Architecture

```
Browser ──▶ React (Vite) ──/api──▶ Express API ──▶ MongoDB (users, workspaces, documents, chats)
                                      │  ▲
                     X-Internal-Key   ▼  │
                                 FastAPI AI service ──▶ MongoDB documentchunks (+ vector index)
                                      │
                                      └──▶ Gemini API (answer generation)
```

The Express API owns users, permissions, documents and chats. Before it calls the AI service,
it decides which documents the user is allowed to search. The AI service only does the AI work:
extract → chunk → embed → store, and retrieve → generate.
See [docs/architecture.md](docs/architecture.md) for the full design and
[docs/api-documentation.md](docs/api-documentation.md) for the endpoints.

## Project structure

```
documind-ai/
├── client/        React + TypeScript frontend (Vite)
├── server/        Express API (auth, workspaces, documents, chats)
├── ai-service/    FastAPI service (extraction, chunking, embeddings, vector search, LLM)
├── docs/          Architecture and API documentation
├── docker-compose.yml   Local MongoDB with Atlas Vector Search
└── render.yaml          Render blueprint for the API + AI service
```

## Getting started

### Prerequisites

- Node.js 20+ and Python 3.11+
- MongoDB. Pick one:
  - **Recommended:** `docker compose up -d`. This runs `mongodb-atlas-local`, which supports `$vectorSearch`.
  - MongoDB Atlas (a free cluster works).
  - Any plain MongoDB, with `VECTOR_SEARCH_MODE=local` in `ai-service/.env`.
- A free Gemini API key from https://aistudio.google.com/apikey, set as `GEMINI_API_KEY` in `ai-service/.env`. The free tier has per-minute and per-day request limits; when they are hit, the chat shows a "quota reached, try again shortly" error. To check which models your key can use, run `cd ai-service && ./venv/bin/python -m app.list_models`, then set `GEMINI_MODEL` if you want a different one.

### 1. Install

```bash
npm install                      # root dev tools (concurrently)
npm --prefix server install
npm --prefix client install

cd ai-service
python3 -m venv venv
source venv/bin/activate
pip install -r requirements-dev.txt
cd ..
```

### 2. Configure

```bash
cp server/.env.example server/.env
cp ai-service/.env.example ai-service/.env
cp client/.env.example client/.env      # optional
```

Set the same random value for `AI_SERVICE_KEY` in both `server/.env` and `ai-service/.env`. Set a long
`JWT_SECRET`. Generate both with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

> The API runs on port **5001** because macOS uses port 5000 for the AirPlay Receiver.

### 3. Run

```bash
docker compose up -d   # if using local MongoDB with vector search
npm run dev            # starts the API (:5001), the client (:5173) and the AI service (:8000)
```

Open http://localhost:5173. The API docs are at http://localhost:5001/api/docs.

The first upload downloads the embedding model (~90 MB) once.

### 4. Test

```bash
npm test                 # all three suites
npm --prefix server test # API: auth, workspace isolation, uploads, chats (in-memory MongoDB)
npm --prefix client test # UI: forms, citations, upload, utils
npm run test:ai          # AI service: extraction, chunking, citations, routes
```

## How the RAG pipeline works

1. **Upload**: Express validates the file (extension, MIME type, magic bytes, size), stores it, and creates a `Document` with status `uploaded`.
2. **Extract**: PyMuPDF reads each page and keeps its page number. DOCX page breaks are approximated from Word's page-break markers. Scanned PDFs with no text get a clear error.
3. **Chunk**: sentences are packed into chunks of about 380 words (~500 tokens) with about 60 words of overlap. A chunk never spans two pages, so citations stay exact.
4. **Embed**: `all-MiniLM-L6-v2` turns each chunk into a normalised 384-dimension vector.
5. **Store**: chunks, their vectors and their metadata go into `documentchunks`. The status becomes `ready`.
6. **Question**: the user asks something. Express works out which ready documents in the workspace the chat is allowed to search.
7. **Retrieve**: the question is embedded, then `$vectorSearch` runs, filtered by `workspaceId` and that list of document IDs. Results below a relevance threshold are dropped.
8. **Generate**: Gemini answers only from the numbered sources and cites them as `[S1]`. If nothing relevant was retrieved, the service says so without calling the LLM.
9. **Respond**: Express stores the answer and the sources it cited. Document titles come from the database, never from the AI response.

## Security notes

- Every document and chat request checks that the user is a member of the workspace. Requests for resources in other workspaces return **404**, so IDs from other tenants are never confirmed.
- The frontend never chooses which document IDs get searched. The server works out the retrieval scope.
- The Gemini API key exists only in the AI service. The AI service accepts requests only when they carry the `X-Internal-Key` header.
- Document text is treated as untrusted. Source text is escaped inside the prompt, and the model is told never to follow instructions found inside documents.
- Uploads, logins and questions are rate limited. Passwords are hashed with bcrypt (12 rounds).
- Cookies are `HttpOnly`, and `Secure` in production. With `SameSite=None`, Secure is always on.

## Deployment

| Service | Where |
| --- | --- |
| React client | Render static site (`render.yaml`, service `documind-web`), or Vercel with `client/vercel.json` |
| Express API | Render (`render.yaml`, service `documind-api`) |
| FastAPI AI service | Render Docker (`ai-service/Dockerfile`). Needs about 1 GB RAM for the embedding model. |
| Database | MongoDB Atlas. The AI service creates the vector index on startup. |
| File storage | Cloudinary (`STORAGE_DRIVER=cloudinary`). Render's disk is ephemeral. |

The Vercel rewrite sends API calls from the same origin as the site, so the auth cookie stays first-party
and `COOKIE_SAMESITE=lax` works. If the client calls the API on a different domain instead, set
`COOKIE_SAMESITE=none` and add the client URL to `CLIENT_URL`.

## Roadmap ideas

- Streaming answers (SSE)
- OCR for scanned PDFs
- Background job queue (BullMQ / Celery) instead of in-process processing
- Usage limits per pricing plan
