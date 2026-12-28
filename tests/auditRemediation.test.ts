import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { Database } from '../server/db';
import { AiGateway } from '../server/services/aiGateway';
import { MAX_PDF_BYTES } from '../server/services/documentExtraction';

const execFileAsync = promisify(execFile);

let app: Express;
let token: string;
let userId: string;

const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

beforeAll(async () => {
  process.env.FIREBASE_ADMIN_DISABLED = 'true';
  vi.stubEnv('GEMINI_API_KEY', '');
  app = await (await import('../server')).createApp();
  const res = await request(app)
    .post('/api/auth/signup')
    .send({ email: `audit-remed-${Date.now()}@example.test`, password: 'Password123', fullName: 'Audit Remediation' });
  expect(res.status).toBe(201);
  token = res.body.token;
  userId = res.body.user.id;
}, 60000);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Audit remediation: sanitized 500 responses', () => {
  it('practice/history returns a generic 500 without leaking internal error details', async () => {
    const spy = vi.spyOn(Database, 'getUserAttempts').mockImplementation(() => {
      throw new Error('SECRET_INTERNAL_DETAIL: relation "practice_attempts" missing at 10.0.0.5');
    });
    const res = await request(app).get('/api/practice/history').set(auth(token));
    expect(res.status).toBe(500);
    expect(res.body.error).toBe('Failed to fetch attempt history.');
    expect(JSON.stringify(res.body)).not.toContain('SECRET_INTERNAL_DETAIL');
    spy.mockRestore();
  });

  it('practice/quota returns a generic 500 without leaking internal error details', async () => {
    const { XpEngine } = await import('../server/xpEngine');
    const spy = vi.spyOn(XpEngine, 'getDailyQuota').mockImplementation(() => {
      throw new Error('SECRET_INTERNAL_DETAIL quota engine exploded');
    });
    const res = await request(app).get('/api/practice/quota').set(auth(token));
    expect(res.status).toBe(500);
    expect(res.body.error).toBe('Failed to fetch practice quota.');
    expect(JSON.stringify(res.body)).not.toContain('SECRET_INTERNAL_DETAIL');
    spy.mockRestore();
  });
});

describe('Audit remediation: PDF size limit aligned with the 10mb body parser', () => {
  it('MAX_PDF_BYTES matches the ~7MB decoded ceiling the parser can carry', () => {
    expect(MAX_PDF_BYTES).toBe(7 * 1024 * 1024);
  });
});

describe('Audit remediation: creator scoped idempotency key dedupes concurrent generations', () => {
  it('same key with differing options/title still runs generation exactly once', async () => {
    const gam = Database.getGamification(userId);
    if (gam) gam.dailyArtifactsCreatedToday = 0;

    let callCount = 0;
    vi.spyOn(AiGateway, 'generateText').mockImplementation(async () => {
      callCount += 1;
      await new Promise((r) => setTimeout(r, 50));
      return {
        text: JSON.stringify({
          title: 'Scoped Key Deck',
          flashcards: [{ id: 'fc-1', front: 'What is rank?', back: 'Dimension of column space' }],
        }),
        model: 'gemini-2.5-flash',
        provider: 'google-genai',
        cacheHit: false,
        inputTokens: 40,
        outputTokens: 60,
        creditsCharged: 1,
        creditsRemaining: 95,
      } as any;
    });

    const idemKey = `scoped-key-${Date.now()}`;
    const base = {
      sourceText: 'Rank-nullity theorem notes for a linear algebra deck.',
      resourceType: 'flashcards',
      subjectId: 'math',
      difficulty: 'medium',
      idempotencyKey: idemKey,
    };
    const [r1, r2] = await Promise.all([
      request(app).post('/api/creator/generate').set(auth(token)).send({ ...base, title: 'Deck A', options: { depthLevel: 'standard' } }),
      request(app).post('/api/creator/generate').set(auth(token)).send({ ...base, title: 'Deck B differing', options: { depthLevel: 'rigorous', includeFormulas: true } }),
    ]);

    expect([r1.status, r2.status].sort()).toEqual([200, 201]);
    expect(r1.body.resource.id).toBe(r2.body.resource.id);
    expect(callCount).toBe(1);
  });
});

describe('Audit remediation: study room hub requires a signing secret in production', () => {
  it('refuses to start in production without STUDY_ROOM_SECRET/SESSION_SECRET', async () => {
    const repoRoot = process.cwd();
    const env: NodeJS.ProcessEnv = { ...process.env, NODE_ENV: 'production' };
    delete env.STUDY_ROOM_SECRET;
    delete env.SESSION_SECRET;
    const script = [
      "import { studyRoomHub } from './server/services/studyRoomHub.ts';",
      "import http from 'node:http';",
      'studyRoomHub.attachWebSocketServer(http.createServer());',
      "console.log('attached-ok');",
    ].join('\n');

    let failure: { code?: unknown; stderr?: string; stdout?: string } | null = null;
    try {
      await execFileAsync(
        process.execPath,
        ['--import', 'tsx', '--input-type=module', '-e', script],
        { cwd: repoRoot, env, timeout: 55000 }
      );
    } catch (err: any) {
      failure = err;
    }

    expect(failure).not.toBeNull();
    const combined = `${failure?.stderr ?? ''}${failure?.stdout ?? ''}`;
    expect(combined).toContain('must be set in production');
  }, 60000);
});
