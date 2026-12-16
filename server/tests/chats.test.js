import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Document } from '../src/models/index.js';
import { createUser, useTestDatabase } from './helpers.js';

vi.mock('../src/services/aiClient.js', () => ({
  AiServiceError: class extends Error {},
  aiClient: { processDocument: vi.fn(), query: vi.fn(), deleteDocument: vi.fn(), health: vi.fn() },
}));
const { aiClient } = await import('../src/services/aiClient.js');

useTestDatabase();

async function readyDocument(workspaceId, uploadedBy, title = 'Research Paper') {
  return Document.create({
    workspaceId,
    uploadedBy,
    title,
    originalName: `${title}.pdf`,
    fileUrl: 'local://x.pdf',
    storageKey: 'x.pdf',
    fileType: 'pdf',
    fileSize: 100,
    status: 'ready',
    totalPages: 10,
    totalChunks: 20,
  });
}

beforeEach(() => {
  vi.mocked(aiClient.query).mockReset();
});

describe('Chats', () => {
  it('asks a question and stores the answer with citations', async () => {
    const { agent, user, workspace } = await createUser();
    const doc = await readyDocument(workspace._id, user._id);

    vi.mocked(aiClient.query).mockResolvedValue({
      answer: 'The main objective is to evaluate RAG systems [S1].',
      sources: [
        { sourceId: 'S1', documentId: doc._id.toString(), pageNumber: 2, chunkId: doc._id.toString(), excerpt: 'Our objective…', score: 0.82 },
      ],
    });

    const chat = await agent.post('/api/chats').send({ workspaceId: workspace._id }).expect(201);
    const res = await agent
      .post(`/api/chats/${chat.body.chat._id}/messages`)
      .send({ content: 'What is the main objective of this paper?' });

    expect(res.status).toBe(201);
    expect(res.body.assistantMessage.content).toContain('[S1]');
    expect(res.body.assistantMessage.sources[0]).toMatchObject({
      documentTitle: 'Research Paper',
      pageNumber: 2,
      sourceId: 'S1',
    });
    expect(res.body.chat.title).toBe('What is the main objective of this paper?');

    // Retrieval is scoped server-side to the workspace's ready documents.
    expect(aiClient.query).toHaveBeenCalledWith(
      expect.objectContaining({ workspaceId: expect.anything(), documentIds: [doc._id] }),
    );

    const messages = await agent.get(`/api/chats/${chat.body.chat._id}/messages`);
    expect(messages.body.messages.map((m) => m.role)).toEqual(['user', 'assistant']);
  });

  it('drops sources that point outside the allowed documents', async () => {
    const { agent, user, workspace } = await createUser();
    const doc = await readyDocument(workspace._id, user._id);
    vi.mocked(aiClient.query).mockResolvedValue({
      answer: 'Answer [S1] [S2]',
      sources: [
        { sourceId: 'S1', documentId: doc._id.toString(), pageNumber: 1, excerpt: 'ok' },
        { sourceId: 'S2', documentId: '0123456789abcdef01234567', pageNumber: 1, excerpt: 'foreign' },
      ],
    });
    const chat = await agent.post('/api/chats').send({ workspaceId: workspace._id }).expect(201);
    const res = await agent.post(`/api/chats/${chat.body.chat._id}/messages`).send({ content: 'Question?' });
    expect(res.body.assistantMessage.sources).toHaveLength(1);
  });

  it('refuses to create a chat over documents from another workspace', async () => {
    const alice = await createUser();
    const mallory = await createUser();
    const aliceDoc = await readyDocument(alice.workspace._id, alice.user._id);

    const res = await mallory.agent
      .post('/api/chats')
      .send({ workspaceId: mallory.workspace._id, documentIds: [aliceDoc._id.toString()] });
    expect(res.status).toBe(400);
  });

  it("never includes another user's private documents in retrieval", async () => {
    const alice = await createUser();
    const bob = await createUser();
    await readyDocument(alice.workspace._id, alice.user._id, 'Alice Secret');
    const bobDoc = await readyDocument(bob.workspace._id, bob.user._id, 'Bob Notes');
    vi.mocked(aiClient.query).mockResolvedValue({ answer: 'ok', sources: [] });

    const chat = await bob.agent.post('/api/chats').send({ workspaceId: bob.workspace._id }).expect(201);
    await bob.agent.post(`/api/chats/${chat.body.chat._id}/messages`).send({ content: 'Anything?' }).expect(201);

    const call = vi.mocked(aiClient.query).mock.calls[0][0];
    expect(call.documentIds.map(String)).toEqual([bobDoc._id.toString()]);
    expect(String(call.workspaceId)).toBe(bob.workspace._id);
  });

  it("does not let users read or post to another user's chat", async () => {
    const alice = await createUser();
    const mallory = await createUser();
    await readyDocument(alice.workspace._id, alice.user._id);
    const chat = await alice.agent.post('/api/chats').send({ workspaceId: alice.workspace._id }).expect(201);
    const id = chat.body.chat._id;

    await mallory.agent.get(`/api/chats/${id}`).expect(404);
    await mallory.agent.get(`/api/chats/${id}/messages`).expect(404);
    await mallory.agent.post(`/api/chats/${id}/messages`).send({ content: 'hi' }).expect(404);
    await mallory.agent.delete(`/api/chats/${id}`).expect(404);
    expect(aiClient.query).not.toHaveBeenCalled();
  });

  it('returns a helpful error when no documents are ready', async () => {
    const { agent, workspace } = await createUser();
    const chat = await agent.post('/api/chats').send({ workspaceId: workspace._id }).expect(201);
    const res = await agent.post(`/api/chats/${chat.body.chat._id}/messages`).send({ content: 'Hello?' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/no processed documents/);
  });

  it('validates the question', async () => {
    const { agent, workspace } = await createUser();
    const chat = await agent.post('/api/chats').send({ workspaceId: workspace._id }).expect(201);
    await agent.post(`/api/chats/${chat.body.chat._id}/messages`).send({ content: '   ' }).expect(400);
    await agent.post(`/api/chats/${chat.body.chat._id}/messages`).send({ content: 'x'.repeat(2001) }).expect(400);
  });

  it('returns 502 and does not keep the question when the AI service fails', async () => {
    const { agent, user, workspace } = await createUser();
    await readyDocument(workspace._id, user._id);
    vi.mocked(aiClient.query).mockRejectedValue(new Error('AI service is unreachable'));

    const chat = await agent.post('/api/chats').send({ workspaceId: workspace._id }).expect(201);
    const res = await agent.post(`/api/chats/${chat.body.chat._id}/messages`).send({ content: 'Hello?' });
    expect(res.status).toBe(502);

    const messages = await agent.get(`/api/chats/${chat.body.chat._id}/messages`);
    expect(messages.body.messages).toHaveLength(0);
  });

  it('lists, renames and deletes chats', async () => {
    const { agent, workspace } = await createUser();
    const chat = await agent.post('/api/chats').send({ workspaceId: workspace._id }).expect(201);
    await agent.patch(`/api/chats/${chat.body.chat._id}`).send({ title: 'Methodology' }).expect(200);

    const list = await agent.get(`/api/chats?workspaceId=${workspace._id}`);
    expect(list.body.chats.map((c) => c.title)).toEqual(['Methodology']);

    await agent.delete(`/api/chats/${chat.body.chat._id}`).expect(200);
    await agent.get(`/api/chats/${chat.body.chat._id}`).expect(404);
  });
});
