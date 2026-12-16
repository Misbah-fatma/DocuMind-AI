import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Chat, Document, DocumentChunk } from '../src/models/index.js';
import { PDF_BYTES, createUser, flush, useTestDatabase } from './helpers.js';

vi.mock('../src/services/aiClient.js', () => ({
  AiServiceError: class extends Error {},
  aiClient: {
    processDocument: vi.fn(),
    query: vi.fn(),
    deleteDocument: vi.fn(),
    health: vi.fn(),
  },
}));
const { aiClient } = await import('../src/services/aiClient.js');

useTestDatabase();

beforeEach(() => {
  vi.mocked(aiClient.processDocument).mockReset().mockResolvedValue({ totalPages: 3, totalChunks: 7 });
  vi.mocked(aiClient.deleteDocument).mockReset().mockResolvedValue({ deleted: 7 });
});

const upload = (agent, workspaceId, buffer = PDF_BYTES, filename = 'paper.pdf', contentType = 'application/pdf') =>
  agent.post('/api/documents/upload').field('workspaceId', workspaceId).attach('file', buffer, { filename, contentType });

describe('Documents', () => {
  it('uploads a valid PDF and processes it to ready', async () => {
    const { agent, workspace } = await createUser();
    const res = await upload(agent, workspace._id);

    expect(res.status).toBe(201);
    expect(res.body.document).toMatchObject({ title: 'paper', fileType: 'pdf', status: 'uploaded' });
    expect(res.body.document.storageKey).toBeUndefined();
    expect(res.body.document.fileUrl).toBe(`/api/documents/${res.body.document._id}/file`);

    await flush();
    const status = await agent.get(`/api/documents/${res.body.document._id}/status`);
    expect(status.body).toMatchObject({ status: 'ready', totalPages: 3, totalChunks: 7 });
    expect(aiClient.processDocument).toHaveBeenCalledOnce();
  });

  it('rejects unsupported file types', async () => {
    const { agent, workspace } = await createUser();
    const res = await upload(agent, workspace._id, Buffer.from('MZ...'), 'virus.exe', 'application/octet-stream');
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/Unsupported file type/);
  });

  it('rejects files whose content does not match the extension', async () => {
    const { agent, workspace } = await createUser();
    const res = await upload(agent, workspace._id, Buffer.from('just text'), 'fake.pdf', 'application/pdf');
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/does not match/);
  });

  it('rejects files exceeding the size limit', async () => {
    const { agent, workspace } = await createUser();
    const big = Buffer.concat([PDF_BYTES, Buffer.alloc(21 * 1024 * 1024)]);
    const res = await upload(agent, workspace._id, big);
    expect(res.status).toBe(413);
  });

  it('makes processing failures visible (e.g. scanned PDF without text)', async () => {
    vi.mocked(aiClient.processDocument).mockRejectedValue(
      new Error('No extractable text found. The PDF may be scanned; OCR is not supported.'),
    );
    const { agent, workspace } = await createUser();
    const res = await upload(agent, workspace._id);
    await flush();

    const doc = await agent.get(`/api/documents/${res.body.document._id}`);
    expect(doc.body.document.status).toBe('failed');
    expect(doc.body.document.errorMessage).toMatch(/No extractable text/);
  });

  it('retries processing for a failed document', async () => {
    vi.mocked(aiClient.processDocument).mockRejectedValueOnce(new Error('AI service is unreachable'));
    const { agent, workspace } = await createUser();
    const res = await upload(agent, workspace._id);
    await flush();

    await agent.post(`/api/documents/${res.body.document._id}/reprocess`).expect(202);
    await flush();
    const status = await agent.get(`/api/documents/${res.body.document._id}/status`);
    expect(status.body.status).toBe('ready');
  });

  it("does not expose documents from another user's workspace", async () => {
    const alice = await createUser();
    const mallory = await createUser();
    const res = await upload(alice.agent, alice.workspace._id);
    const id = res.body.document._id;

    await mallory.agent.get(`/api/documents/${id}`).expect(404);
    await mallory.agent.get(`/api/documents/${id}/status`).expect(404);
    await mallory.agent.get(`/api/documents/${id}/file`).expect(404);
    await mallory.agent.delete(`/api/documents/${id}`).expect(404);
    await mallory.agent.get(`/api/documents?workspaceId=${alice.workspace._id}`).expect(404);
    await upload(mallory.agent, alice.workspace._id).expect(404);
  });

  it('lists and searches documents', async () => {
    const { agent, workspace } = await createUser();
    await upload(agent, workspace._id, PDF_BYTES, 'Annual Report.pdf');
    await upload(agent, workspace._id, Buffer.from('hello'), 'notes.txt', 'text/plain');

    const all = await agent.get(`/api/documents?workspaceId=${workspace._id}`);
    expect(all.body.documents).toHaveLength(2);

    const search = await agent.get(`/api/documents?workspaceId=${workspace._id}&search=annual`);
    expect(search.body.documents.map((d) => d.title)).toEqual(['Annual Report']);
  });

  it('serves the original file to authorized users', async () => {
    const { agent, workspace } = await createUser();
    const res = await upload(agent, workspace._id);
    const file = await agent.get(`/api/documents/${res.body.document._id}/file`);
    expect(file.status).toBe(200);
    expect(file.headers['content-type']).toBe('application/pdf');
  });

  it('deletes a document along with its chunks, vectors and chat references', async () => {
    const { agent, workspace } = await createUser();
    const res = await upload(agent, workspace._id);
    const id = res.body.document._id;
    await flush();

    await DocumentChunk.create({ documentId: id, workspaceId: workspace._id, chunkIndex: 0, pageNumber: 1, content: 'x' });
    const chat = await agent.post('/api/chats').send({ workspaceId: workspace._id, documentIds: [id] }).expect(201);

    await agent.delete(`/api/documents/${id}`).expect(200);

    expect(aiClient.deleteDocument).toHaveBeenCalledWith(expect.anything());
    expect(await Document.findById(id)).toBeNull();
    expect(await DocumentChunk.countDocuments({ documentId: id })).toBe(0);
    expect((await Chat.findById(chat.body.chat._id)).documentIds).toHaveLength(0);
  });

  it('only lets the uploader or an admin delete a document', async () => {
    const owner = await createUser();
    const member = await createUser();
    await owner.agent
      .post(`/api/workspaces/${owner.workspace._id}/members`)
      .send({ email: member.user.email })
      .expect(201);

    const res = await upload(owner.agent, owner.workspace._id);
    await member.agent.get(`/api/documents/${res.body.document._id}`).expect(200);
    await member.agent.delete(`/api/documents/${res.body.document._id}`).expect(403);
  });
});
