import { z } from 'zod';
import { objectId } from './common.js';

export const createChatSchema = z.object({
  workspaceId: objectId,
  documentIds: z.array(objectId).max(50).default([]),
  title: z.string().trim().min(1).max(120).optional(),
});

export const listChatsQuery = z.object({
  workspaceId: objectId,
  search: z.string().trim().max(100).optional(),
});

export const renameChatSchema = z.object({
  title: z.string().trim().min(1).max(120),
});

export const askQuestionSchema = z.object({
  content: z.string().trim().min(1, 'Question cannot be empty').max(2000, 'Question is too long (max 2000 characters)'),
});
