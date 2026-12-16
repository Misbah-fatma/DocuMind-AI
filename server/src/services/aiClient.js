import { config } from '../config/env.js';

export class AiServiceError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'AiServiceError';
    this.status = status;
  }
}

function describeDetail(detail, status) {
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) return 'AI service rejected the request (invalid payload)';
  return `AI service error (${status})`;
}

async function request(path, { method = 'POST', body, json, timeoutMs = 60_000 } = {}) {
  const headers = { 'X-Internal-Key': config.aiServiceKey };
  let payload = body;
  if (json !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(json);
  }

  let res;
  try {
    res = await fetch(`${config.aiServiceUrl}${path}`, {
      method,
      headers,
      body: payload,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const reason = err?.name === 'TimeoutError' ? 'timed out' : 'is unreachable';
    throw new AiServiceError(`AI service ${reason}`, 503);
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) throw new AiServiceError(describeDetail(data?.detail, res.status), res.status);
  // A 200 that isn't JSON means AI_SERVICE_URL points somewhere else (e.g. the static site).
  if (data === null) throw new AiServiceError('AI service returned an unexpected response; check AI_SERVICE_URL', 502);
  return data;
}

export const aiClient = {
  /** Extract, chunk, embed and store a document. Returns { totalPages, totalChunks }. */
  processDocument({ documentId, workspaceId, fileType, fileName, buffer }) {
    const form = new FormData();
    form.append('documentId', String(documentId));
    form.append('workspaceId', String(workspaceId));
    form.append('fileType', fileType);
    form.append('file', new Blob([buffer]), fileName);
    return request('/ai/process-document', { body: form, timeoutMs: 15 * 60_000 });
  },

  /** Retrieve relevant chunks and generate a grounded answer. Returns { answer, sources }. */
  query({ question, workspaceId, documentIds, history }) {
    return request('/ai/query', {
      json: {
        question,
        workspaceId: String(workspaceId),
        documentIds: documentIds.map(String),
        history,
      },
      timeoutMs: 3 * 60_000,
    });
  },

  deleteDocument(documentId) {
    return request(`/ai/documents/${documentId}`, { method: 'DELETE', timeoutMs: 30_000 });
  },

  health() {
    return request('/health', { method: 'GET', timeoutMs: 5_000 });
  },
};
