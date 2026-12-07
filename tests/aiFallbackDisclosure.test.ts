import { beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
let app: Express, token: string;
beforeAll(async () => {
  vi.stubEnv('GEMINI_API_KEY', '');
  vi.stubEnv('FIREBASE_ADMIN_DISABLED', 'true');
  app = await (await import('../server')).createApp();
  const signup = await request(app).post('/api/auth/signup').send({ email: `fallback-${Date.now()}@example.test`, password: 'Password123', fullName: 'Fallback Test' });
  expect(signup.status).toBe(201); token = signup.body.token;
}, 60000);

describe('AI fallback disclosure', () => {
  it('returns explicit 503 AI error instead of fabricating template Hessian slides when GEMINI_API_KEY is missing', async () => {
    const response = await request(app).post('/api/creator/generate').set('Authorization', `Bearer ${token}`).send({
      sourceType: 'text',
      sourceText: 'Cellular respiration converts glucose into ATP through glycolysis and oxidative phosphorylation.',
      resourceType: 'slides',
      title: 'Cellular Respiration',
      subjectId: 'biology',
      difficulty: 'medium',
    });
    expect(response.status).toBe(503);
    expect(response.body.code).toBe('API_KEY_MISSING');
    expect(response.body.resource).toBeUndefined();
    const list = await request(app).get('/api/creator/resources').set('Authorization', `Bearer ${token}`);
    expect(list.status).toBe(200);
    expect(list.body.resources).toEqual([]);
  });
  it('does not fabricate a Copilot answer, code, citations, or artifact when the model is unavailable', async () => {
    const before = await request(app).get('/api/copilot/quota').set('Authorization', `Bearer ${token}`);
    const response = await request(app).post('/api/copilot/chat').set('Authorization', `Bearer ${token}`).send({prompt:'Write code to solve the heat equation', mode:'code_tutor'});
    expect(response.status).toBe(200);
    expect(response.body.message.content).toContain('AI tutor is currently offline');
    expect(response.body.modelUsed).toBe('unavailable');
    expect(response.body.message.content).not.toContain('production-grade');
    expect(response.body.citations).toEqual([]);
    expect(response.body.artifact).toBeUndefined();
    const after = await request(app).get('/api/copilot/quota').set('Authorization', `Bearer ${token}`);
    expect(after.body.quota.used).toBe(before.body.quota.used);
    expect(response.body.doubtQuota.used).toBe(before.body.quota.used);
  });
  it('does not consume quota for an unavailable streamed model', async () => {
    const before = await request(app).get('/api/copilot/quota').set('Authorization', `Bearer ${token}`);
    const response = await request(app).post('/api/copilot/stream').set('Authorization', `Bearer ${token}`).send({prompt:'Explain an integral'});
    expect(response.status).toBe(200); expect(response.text).toContain('unavailable');
    const after = await request(app).get('/api/copilot/quota').set('Authorization', `Bearer ${token}`);
    expect(after.body.quota.used).toBe(before.body.quota.used);
  });
  it('labels generic chat guidance when AI is unavailable', async () => {
    const response = await request(app).post('/api/ai/chat').set('Authorization', `Bearer ${token}`).send({ prompt: 'Explain the meaning of a derivative.', mode: 'conceptual_explainer' });
    expect(response.status).toBe(200);
    expect(response.body.fallback).toBe(true);
    expect(response.body.reply).toContain('AI is unavailable');
  });
});
