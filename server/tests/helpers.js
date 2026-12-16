import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { createApp } from '../src/app.js';

export const app = createApp();

/** Spins up an in-memory MongoDB for the current test file. */
export function useTestDatabase() {
  let mongo;
  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
  });
  afterEach(async () => {
    const collections = await mongoose.connection.db.collections();
    await Promise.all(collections.map((c) => c.deleteMany({})));
  });
  afterAll(async () => {
    await mongoose.disconnect();
    await mongo?.stop();
  });
}

let counter = 0;

/** Registers a user and returns a supertest agent that carries the auth cookie. */
export async function createUser(overrides = {}) {
  counter += 1;
  const agent = request.agent(app);
  const body = {
    name: overrides.name ?? `User ${counter}`,
    email: overrides.email ?? `user${counter}@example.com`,
    password: overrides.password ?? 'password123',
  };
  const res = await agent.post('/api/auth/register').send(body);
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);

  const ws = await agent.get('/api/workspaces');
  return { agent, user: res.body.user, workspace: ws.body.workspaces[0], credentials: body };
}

export const PDF_BYTES = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');

/** Wait until queued microtasks / background processing settle. */
export const flush = () => new Promise((resolve) => setTimeout(resolve, 50));
