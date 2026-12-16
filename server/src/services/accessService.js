import { Chat, Document, Workspace } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { isValidId } from '../utils/helpers.js';

/**
 * Every workspace-scoped operation goes through these helpers.
 * A user who is not a member gets 404 (not 403) so IDs of other tenants are never confirmed.
 */
export async function requireWorkspaceMember(workspaceId, userId, allowedRoles) {
  const id = workspaceId?.toString();
  if (!isValidId(id)) throw ApiError.notFound('Workspace not found');

  const workspace = await Workspace.findOne({ _id: id, 'members.userId': userId });
  if (!workspace) throw ApiError.notFound('Workspace not found');

  const member = workspace.members.find((m) => m.userId.equals(userId));
  if (allowedRoles && !allowedRoles.includes(member.role)) {
    throw ApiError.forbidden();
  }
  return { workspace, role: member.role };
}

export async function getAccessibleDocument(documentId, userId) {
  if (!isValidId(documentId)) throw ApiError.notFound('Document not found');
  const document = await Document.findById(documentId).select('+storageKey');
  if (!document) throw ApiError.notFound('Document not found');

  try {
    const { workspace, role } = await requireWorkspaceMember(document.workspaceId, userId);
    return { document, workspace, role };
  } catch {
    throw ApiError.notFound('Document not found');
  }
}

/** Chats are private to their creator, and the creator must still be a workspace member. */
export async function getOwnedChat(chatId, userId) {
  if (!isValidId(chatId)) throw ApiError.notFound('Chat not found');
  const chat = await Chat.findOne({ _id: chatId, userId });
  if (!chat) throw ApiError.notFound('Chat not found');

  try {
    const { workspace } = await requireWorkspaceMember(chat.workspaceId, userId);
    return { chat, workspace };
  } catch {
    throw ApiError.notFound('Chat not found');
  }
}

/** Ensures every ID refers to a document inside the given workspace. */
export async function assertDocumentsInWorkspace(documentIds, workspaceId) {
  if (!documentIds.length) return [];
  const unique = [...new Set(documentIds.map(String))];
  const docs = await Document.find({ _id: { $in: unique }, workspaceId }).select('_id title status');
  if (docs.length !== unique.length) {
    throw ApiError.badRequest('One or more documents were not found in this workspace');
  }
  return docs;
}
