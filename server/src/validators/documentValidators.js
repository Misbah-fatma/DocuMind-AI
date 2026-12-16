import { z } from 'zod';
import { DOCUMENT_STATUSES } from '../models/index.js';
import { objectId } from './common.js';

export const uploadBodySchema = z.object({
  workspaceId: objectId,
  title: z.string().trim().max(200).optional(),
});

export const listDocumentsQuery = z.object({
  workspaceId: objectId,
  search: z.string().trim().max(100).optional(),
  status: z.enum(DOCUMENT_STATUSES).optional(),
});
