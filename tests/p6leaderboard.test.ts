import { beforeAll, describe, expect, it, vi } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import type { Express } from 'express';

vi.mock('../server/services/firebaseAdmin', () => ({ adminAuth: null, adminDb: null }));

let app: Express;
let visibleToken: string;
let hiddenToken: string;
let hiddenUserId: string;
let visibleUserId: string;

async function signup(label: string) {
  const res = await request(app).post('/api/auth/signup').send({
    email: `${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`,
    password: 'Password123!',
    fullName: label,
  });
  expect(res.status).toBe(201);
  return res.body;
}

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.LEARNCO_DB_FILE = join(mkdtempSync(join(tmpdir(), 'learnco-p6-leaderboard-')), 'db.json');
  app = await (await import('../server')).createApp();

  const visible = await signup('visible-scholar');
  visibleToken = visible.token;
  visibleUserId = visible.user.id;

  const hidden = await signup('hidden-scholar');
  hiddenToken = hidden.token;
  hiddenUserId = hidden.user.id;

  const settings = await request(app)
    .put('/api/user/settings')
    .set('Authorization', `Bearer ${hiddenToken}`)
    .send({ privacy: { leaderboardVisibility: false } });
  expect(settings.status).toBe(200);
});

describe('P6 leaderboard privacy probe', () => {
  it('does not expose users who disabled leaderboard visibility', async () => {
    const response = await request(app)
      .get('/api/leaderboard')
      .set('Authorization', `Bearer ${visibleToken}`);
    expect(response.status).toBe(200);
    const ids = response.body.leaderboard.map((entry: any) => entry.userId);
    expect(ids).toContain(visibleUserId);
    expect(ids).not.toContain(hiddenUserId);
  });

  it('still shows an opted-out user their own entry', async () => {
    const response = await request(app)
      .get('/api/leaderboard')
      .set('Authorization', `Bearer ${hiddenToken}`);
    expect(response.status).toBe(200);
    const ids = response.body.leaderboard.map((entry: any) => entry.userId);
    expect(ids).toContain(hiddenUserId);
  });
});