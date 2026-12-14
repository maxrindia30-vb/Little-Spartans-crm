import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { signToken } from './middleware/auth.js';

describe('Little Spartans API v1', () => {
  const app = createApp();

  it('returns 401 when accessing admin overview without token', async () => {
    const res = await request(app).get('/api/v1/admin/overview');
    expect(res.status).toBe(401);
  });

  it('returns 403 when a coach accesses admin overview', async () => {
    const coachToken = signToken({
      id: '00000000-0000-0000-0000-000000000001',
      email: 'coach@littlespartans.co.in',
      role: 'coach',
      fullName: 'Arun Prakash',
    });

    const res = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${coachToken}`);

    expect(res.status).toBe(403);
  });

  it('returns 400 on invalid login payload', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'not-an-email', password: '12' });

    expect(res.status).toBe(400);
  });

  it('returns 404 on unknown route', async () => {
    const res = await request(app).get('/api/v1/nonexistent');
    expect(res.status).toBe(404);
  });
});
