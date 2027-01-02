import { beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { FEATURES_BY_ID } from '../src/utils/navigationFeatures';
import { SUPPORTED_LANGUAGES } from '../src/i18n/languages';

let app: Express;
let token: string;

const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

beforeAll(async () => {
  process.env.FIREBASE_ADMIN_DISABLED = 'true';
  vi.stubEnv('GEMINI_API_KEY', '');
  app = await (await import('../server')).createApp();
  const res = await request(app)
    .post('/api/auth/signup')
    .send({
      email: `studio-${Date.now()}@example.test`,
      password: 'Password123',
      fullName: 'Studio Tester',
    });
  expect(res.status).toBe(201);
  token = res.body.token;
}, 60000);

describe('Study Studio integration', () => {
  it('registers study-studio in the navigation catalogue', () => {
    const feature = FEATURES_BY_ID.get('study-studio');
    expect(feature).toBeDefined();
    expect(feature?.label).toBe('Study studio');
  });

  it('requires authentication on all Study Studio AI endpoints', async () => {
    const endpoints = [
      '/api/study-studio/podcast/script',
      '/api/study-studio/podcast/synthesize',
      '/api/study-studio/lecture/transcribe',
      '/api/study-studio/lecture/notes',
      '/api/study-studio/essay/grade',
      '/api/study-studio/explainer/storyboard',
      '/api/study-studio/explainer/narrate',
      '/api/study-studio/arcade/extract',
      '/api/study-studio/translate',
      '/api/study-studio/import-url',
      '/api/study-studio/quiz/generate',
      '/api/study-studio/exam/generate',
      '/api/study-studio/tutor/ask',
      '/api/study-studio/source/chapters',
      '/api/study-studio/source/summary',
      '/api/study-studio/source/mindmap',
    ];
    for (const path of endpoints) {
      const res = await request(app).post(path).send({});
      expect(res.status).toBe(401);
    }
  });

  it('exposes multilingual catalog including RTL languages', () => {
    expect(SUPPORTED_LANGUAGES.length).toBeGreaterThanOrEqual(50);
    for (const code of ['ar', 'he', 'ur', 'fa', 'ps', 'sd']) {
      const lang = SUPPORTED_LANGUAGES.find((l) => l.code === code);
      expect(lang).toBeDefined();
      expect(lang?.dir).toBe('rtl');
    }
  });

  it('validates input on public /api/i18n/translate endpoint', async () => {
    const missingLang = await request(app)
      .post('/api/i18n/translate')
      .send({ strings: { a: 'Hello' } });
    expect(missingLang.status).toBe(400);

    const missingStrings = await request(app)
      .post('/api/i18n/translate')
      .send({ targetLanguage: 'Spanish' });
    expect(missingStrings.status).toBe(400);
  });

  it('returns 503 GEMINI_NOT_CONFIGURED on public /api/i18n/translate when key is unset', async () => {
    const res = await request(app)
      .post('/api/i18n/translate')
      .send({
        targetLanguage: 'French',
        strings: { greeting: 'Welcome back to LearnCo' },
      });
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('GEMINI_NOT_CONFIGURED');
  });

  it('returns 503 GEMINI_NOT_CONFIGURED instead of fabricating AI output when key is unset', async () => {
    const res = await request(app)
      .post('/api/study-studio/podcast/script')
      .set(auth(token))
      .send({
        content: 'Photosynthesis converts light energy into chemical energy stored in glucose.',
        format: 'dual_podcast',
        length: 'brief',
      });
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('GEMINI_NOT_CONFIGURED');
  });
});
