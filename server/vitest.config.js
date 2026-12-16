import path from 'node:path';
import { defineConfig } from 'vitest/config';

// Pin the mongod binary cache so tests behave the same from any working directory.
const MONGO_CACHE = path.resolve(import.meta.dirname, 'node_modules/.cache/mongodb-memory-server');

export default defineConfig({
  test: {
    environment: 'node',
    globalSetup: './tests/globalSetup.js',
    testTimeout: 30_000,
    hookTimeout: 120_000, // first run downloads a MongoDB binary
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'test-secret-that-is-long-enough-for-hs256-signing',
      UPLOAD_DIR: '.test-uploads',
      AI_SERVICE_KEY: 'test-internal-key',
      MONGOMS_DOWNLOAD_DIR: MONGO_CACHE,
    },
  },
});
