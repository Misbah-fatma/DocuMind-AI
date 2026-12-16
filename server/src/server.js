import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { config } from './config/env.js';
import { failInterruptedDocuments } from './services/documentService.js';

async function start() {
  await connectDB();
  await failInterruptedDocuments();

  const app = createApp();
  const server = app.listen(config.port, () => {
    console.log(`[server] DocuMind API listening on http://localhost:${config.port}`);
    console.log(`[server] API docs at http://localhost:${config.port}/api/docs`);
  });

  const shutdown = async (signal) => {
    console.log(`[server] ${signal} received, shutting down`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('[server] failed to start:', err);
  process.exit(1);
});
