import { z } from 'zod';
import { objectId } from './common.js';

export const workspaceBodySchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
});

export const addMemberSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')),
  role: z.enum(['admin', 'member']).default('member'),
});

export const updateMemberSchema = z.object({
  role: z.enum(['admin', 'member']),
});

export const memberParams = z.object({ id: objectId, userId: objectId });
