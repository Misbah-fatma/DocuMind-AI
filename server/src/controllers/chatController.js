import { Chat, Document, Message } from '../models/index.js';
import {
  assertDocumentsInWorkspace,
  getOwnedChat,
  requireWorkspaceMember,
} from '../services/accessService.js';
import { aiClient } from '../services/aiClient.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegex, truncate } from '../utils/helpers.js';

const HISTORY_MESSAGES = 6;

export async function createChat(req, res) {
  const { workspaceId, documentIds, title } = req.validated.body;
  await requireWorkspaceMember(workspaceId, req.user._id);
  await assertDocumentsInWorkspace(documentIds, workspaceId);

  const chat = await Chat.create({
    workspaceId,
    userId: req.user._id,
    documentIds: [...new Set(documentIds)],
    title: title || 'New chat',
  });
  res.status(201).json({ chat });
}

export async function listChats(req, res) {
  const { workspaceId, search } = req.validated.query;
  await requireWorkspaceMember(workspaceId, req.user._id);

  const filter = { workspaceId, userId: req.user._id };
  if (search) filter.title = { $regex: escapeRegex(search), $options: 'i' };

  const chats = await Chat.find(filter).sort({ updatedAt: -1 }).limit(200).populate('documentIds', 'title');
  res.json({ chats });
}

export async function getChat(req, res) {
  const { chat } = await getOwnedChat(req.validated.params.id, req.user._id);
  await chat.populate('documentIds', 'title status fileType totalPages');
  res.json({ chat });
}

export async function renameChat(req, res) {
  const { chat } = await getOwnedChat(req.validated.params.id, req.user._id);
  chat.title = req.validated.body.title;
  await chat.save();
  res.json({ chat });
}

export async function deleteChat(req, res) {
  const { chat } = await getOwnedChat(req.validated.params.id, req.user._id);
  await Message.deleteMany({ chatId: chat._id });
  await chat.deleteOne();
  res.json({ message: 'Chat deleted' });
}

export async function getMessages(req, res) {
  const { chat } = await getOwnedChat(req.validated.params.id, req.user._id);
  const messages = await Message.find({ chatId: chat._id }).sort({ createdAt: 1 });
  res.json({ messages });
}

export async function askQuestion(req, res) {
  const { chat } = await getOwnedChat(req.validated.params.id, req.user._id);
  const { content } = req.validated.body;

  // Resolve the retrieval scope server-side. Never trust document IDs from the client:
  // only READY documents that belong to this chat's workspace are searchable.
  const scope = { workspaceId: chat.workspaceId, status: 'ready' };
  if (chat.documentIds.length) scope._id = { $in: chat.documentIds };
  const documents = await Document.find(scope).select('_id title');

  if (!documents.length) {
    throw ApiError.badRequest(
      chat.documentIds.length
        ? 'None of the documents in this chat are ready. Wait for processing to finish or pick other documents.'
        : 'This workspace has no processed documents yet. Upload a document first.',
    );
  }

  const previous = await Message.find({ chatId: chat._id }).sort({ createdAt: -1 }).limit(HISTORY_MESSAGES);
  const history = previous.reverse().map((m) => ({ role: m.role, content: m.content }));

  const userMessage = await Message.create({ chatId: chat._id, role: 'user', content });

  let result;
  try {
    result = await aiClient.query({
      question: content,
      workspaceId: chat.workspaceId,
      documentIds: documents.map((d) => d._id),
      history,
    });
  } catch (err) {
    await userMessage.deleteOne();
    throw new ApiError(502, err.message || 'The AI service failed to answer. Please try again.');
  }

  // Titles come from our DB, not the AI service; drop any source outside the allowed scope.
  const titles = new Map(documents.map((d) => [d._id.toString(), d.title]));
  const sources = (result.sources ?? [])
    .filter((s) => titles.has(String(s.documentId)))
    .map((s) => ({
      sourceId: s.sourceId,
      documentId: s.documentId,
      documentTitle: titles.get(String(s.documentId)),
      pageNumber: s.pageNumber,
      chunkId: s.chunkId,
      excerpt: truncate(s.excerpt ?? '', 600),
      score: s.score,
    }));

  const assistantMessage = await Message.create({
    chatId: chat._id,
    role: 'assistant',
    content: result.answer || "I couldn't generate an answer.",
    sources,
  });

  if (chat.title === 'New chat') chat.title = truncate(content, 60);
  chat.lastMessageAt = new Date();
  await chat.save();

  res.status(201).json({ userMessage, assistantMessage, chat });
}
