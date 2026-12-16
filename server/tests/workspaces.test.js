import { describe, expect, it } from 'vitest';
import { createUser, useTestDatabase } from './helpers.js';

useTestDatabase();

describe('Workspaces', () => {
  it('lists only the workspaces the user belongs to', async () => {
    const alice = await createUser();
    await createUser();
    const res = await alice.agent.get('/api/workspaces');
    expect(res.status).toBe(200);
    expect(res.body.workspaces).toHaveLength(1);
    expect(res.body.workspaces[0].role).toBe('owner');
  });

  it("does not let users access another user's workspace by changing the ID", async () => {
    const alice = await createUser();
    const mallory = await createUser();

    const get = await mallory.agent.get(`/api/workspaces/${alice.workspace._id}`);
    expect(get.status).toBe(404);

    const patch = await mallory.agent.patch(`/api/workspaces/${alice.workspace._id}`).send({ name: 'pwned' });
    expect(patch.status).toBe(404);

    const del = await mallory.agent.delete(`/api/workspaces/${alice.workspace._id}`);
    expect(del.status).toBe(404);

    const stats = await mallory.agent.get(`/api/workspaces/${alice.workspace._id}/stats`);
    expect(stats.status).toBe(404);
  });

  it('rejects malformed IDs', async () => {
    const alice = await createUser();
    const res = await alice.agent.get('/api/workspaces/not-an-id');
    expect(res.status).toBe(400);
  });

  it('enforces roles for members', async () => {
    const owner = await createUser();
    const member = await createUser();

    await owner.agent
      .post(`/api/workspaces/${owner.workspace._id}/members`)
      .send({ email: member.user.email, role: 'member' })
      .expect(201);

    // Member can read but not rename or delete.
    await member.agent.get(`/api/workspaces/${owner.workspace._id}`).expect(200);
    await member.agent.patch(`/api/workspaces/${owner.workspace._id}`).send({ name: 'Nope' }).expect(403);
    await member.agent.delete(`/api/workspaces/${owner.workspace._id}`).expect(403);

    // Owner promotes to admin; admin can rename.
    await owner.agent
      .patch(`/api/workspaces/${owner.workspace._id}/members/${member.user._id}`)
      .send({ role: 'admin' })
      .expect(200);
    await member.agent.patch(`/api/workspaces/${owner.workspace._id}`).send({ name: 'Renamed' }).expect(200);

    // Member can leave.
    await member.agent.delete(`/api/workspaces/${owner.workspace._id}/members/${member.user._id}`).expect(200);
    await member.agent.get(`/api/workspaces/${owner.workspace._id}`).expect(404);
  });

  it('prevents deleting the last workspace but allows deleting extra ones', async () => {
    const alice = await createUser();
    await alice.agent.delete(`/api/workspaces/${alice.workspace._id}`).expect(400);

    const created = await alice.agent.post('/api/workspaces').send({ name: 'Research' }).expect(201);
    await alice.agent.delete(`/api/workspaces/${created.body.workspace._id}`).expect(200);
  });
});
