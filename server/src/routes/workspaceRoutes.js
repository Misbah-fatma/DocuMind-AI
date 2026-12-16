import { Router } from 'express';
import * as ws from '../controllers/workspaceController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../validators/common.js';
import {
  addMemberSchema,
  memberParams,
  updateMemberSchema,
  workspaceBodySchema,
} from '../validators/workspaceValidators.js';

export const workspaceRouter = Router();

workspaceRouter.use(requireAuth);

workspaceRouter.post('/', validate({ body: workspaceBodySchema }), ws.createWorkspace);
workspaceRouter.get('/', ws.listWorkspaces);
workspaceRouter.get('/:id', validate({ params: idParams }), ws.getWorkspace);
workspaceRouter.patch('/:id', validate({ params: idParams, body: workspaceBodySchema }), ws.updateWorkspace);
workspaceRouter.delete('/:id', validate({ params: idParams }), ws.deleteWorkspace);
workspaceRouter.get('/:id/stats', validate({ params: idParams }), ws.getWorkspaceStats);

workspaceRouter.post('/:id/members', validate({ params: idParams, body: addMemberSchema }), ws.addMember);
workspaceRouter.patch(
  '/:id/members/:userId',
  validate({ params: memberParams, body: updateMemberSchema }),
  ws.updateMember,
);
workspaceRouter.delete('/:id/members/:userId', validate({ params: memberParams }), ws.removeMember);
