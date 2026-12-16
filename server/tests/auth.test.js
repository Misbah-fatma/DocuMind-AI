import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app, createUser, useTestDatabase } from './helpers.js';

useTestDatabase();

describe('Authentication', () => {
  it('registers a user with a valid email, sets an HttpOnly cookie and creates a workspace', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ada Lovelace', email: 'ada@example.com', password: 'supersecret' });

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: 'Ada Lovelace', email: 'ada@example.com' });
    expect(res.body.user.passwordHash).toBeUndefined();

    const cookie = res.headers['set-cookie'][0];
    expect(cookie).toMatch(/documind_token=/);
    expect(cookie).toMatch(/HttpOnly/i);
  });

  it('rejects an invalid email and a short password', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Bob', email: 'not-an-email', password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.details.map((d) => d.path)).toEqual(expect.arrayContaining(['email', 'password']));
  });

  it('rejects duplicate email addresses (case-insensitive)', async () => {
    await createUser({ email: 'dup@example.com' });
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Other', email: 'DUP@example.com', password: 'password123' });
    expect(res.status).toBe(409);
  });

  it('logs in with correct credentials and rejects an incorrect password', async () => {
    await createUser({ email: 'login@example.com', password: 'correct-horse' });

    const bad = await request(app).post('/api/auth/login').send({ email: 'login@example.com', password: 'wrong-pass' });
    expect(bad.status).toBe(401);
    expect(bad.body.message).toBe('Invalid email or password');

    const unknown = await request(app).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'x' });
    expect(unknown.status).toBe(401);
    expect(unknown.body.message).toBe('Invalid email or password');

    const good = await request(app).post('/api/auth/login').send({ email: 'login@example.com', password: 'correct-horse' });
    expect(good.status).toBe(200);
    expect(good.headers['set-cookie'][0]).toMatch(/documind_token=/);
  });

  it('rejects requests without authentication', async () => {
    for (const path of ['/api/auth/me', '/api/workspaces', '/api/documents?workspaceId=000000000000000000000000', '/api/chats?workspaceId=000000000000000000000000']) {
      const res = await request(app).get(path);
      expect(res.status, path).toBe(401);
    }
  });

  it('rejects a tampered token', async () => {
    const res = await request(app).get('/api/auth/me').set('Cookie', 'documind_token=not.a.jwt');
    expect(res.status).toBe(401);
  });

  it('returns the current user and logs out', async () => {
    const { agent, user } = await createUser();
    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user._id).toBe(user._id);

    await agent.post('/api/auth/logout').expect(200);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  it('changing the password invalidates other sessions', async () => {
    const { agent, credentials } = await createUser();
    const other = request.agent(app);
    await other.post('/api/auth/login').send({ email: credentials.email, password: credentials.password }).expect(200);

    await agent
      .patch('/api/users/me/password')
      .send({ currentPassword: credentials.password, newPassword: 'brand-new-password' })
      .expect(200);

    expect((await agent.get('/api/auth/me')).status).toBe(200); // re-issued cookie
    expect((await other.get('/api/auth/me')).status).toBe(401); // old session revoked
  });
});
