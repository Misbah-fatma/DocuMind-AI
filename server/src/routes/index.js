import { Router } from 'express';
import mongoose from 'mongoose';
import { aiClient } from '../services/aiClient.js';
import { authRouter, userRouter } from './authRoutes.js';
import { chatRouter } from './chatRoutes.js';
import { documentRouter } from './documentRoutes.js';
import { workspaceRouter } from './workspaceRoutes.js';

export const apiRouter = Router();

apiRouter.get('/health', async (_req, res) => {
  const ai = await aiClient
    .health()
    .then(() => 'ok')
    .catch(() => 'unavailable');
  res.json({
    status: 'ok',
    database: mongoose.connection.readyState === 1 ? 'ok' : 'disconnected',
    aiService: ai,
  });
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/users', userRouter);
apiRouter.use('/workspaces', workspaceRouter);
apiRouter.use('/documents', documentRouter);
apiRouter.use('/chats', chatRouter);
