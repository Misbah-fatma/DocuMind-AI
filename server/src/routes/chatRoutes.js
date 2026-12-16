import { Router } from 'express';
import * as chats from '../controllers/chatController.js';
import { requireAuth } from '../middleware/auth.js';
import { queryLimiter } from '../middleware/rateLimiters.js';
import { validate } from '../middleware/validate.js';
import {
  askQuestionSchema,
  createChatSchema,
  listChatsQuery,
  renameChatSchema,
} from '../validators/chatValidators.js';
import { idParams } from '../validators/common.js';

export const chatRouter = Router();

chatRouter.use(requireAuth);

chatRouter.post('/', validate({ body: createChatSchema }), chats.createChat);
chatRouter.get('/', validate({ query: listChatsQuery }), chats.listChats);
chatRouter.get('/:id', validate({ params: idParams }), chats.getChat);
chatRouter.patch('/:id', validate({ params: idParams, body: renameChatSchema }), chats.renameChat);
chatRouter.delete('/:id', validate({ params: idParams }), chats.deleteChat);
chatRouter.get('/:id/messages', validate({ params: idParams }), chats.getMessages);
chatRouter.post(
  '/:id/messages',
  queryLimiter,
  validate({ params: idParams, body: askQuestionSchema }),
  chats.askQuestion,
);
