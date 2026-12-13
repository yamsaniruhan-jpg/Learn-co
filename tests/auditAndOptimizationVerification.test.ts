import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import type { Express } from 'express';

const mocks = vi.hoisted(() => ({
  generateContent: vi.fn(),
  generateContentStream: vi.fn<(...args: any[]) => any>(),
  enableStreamMock: true,
  verifyIdToken: vi.fn(),
}));

vi.mock('@google/genai', async () => {
  const actual = await vi.importActual<typeof import('@google/genai')>('@google/genai');
  return {
    ...actual,
    GoogleGenAI: class {
      models: any;
      constructor() {
        this.models = mocks.enableStreamMock
          ? {
              generateContent: mocks.generateContent,
              generateContentStream: mocks.generateContentStream,
            }
          : {
              generateContent: mocks.generateContent,
            };
      }
    },
  };
});

vi.mock('../server/services/firebaseAdmin', () => ({
  adminAuth: { verifyIdToken: mocks.verifyIdToken },
  adminDb: null,
}));

const OWNER_EMAIL = 'yamsaniruhan@gmail.com';
let app: Express;
let Database: typeof import('../server/db').Database;
let AiGateway: typeof import('../server/services/aiGateway').AiGateway;
let AiResponseCache: typeof import('../server/services/aiResponseCache').AiResponseCache;
let CopilotGateway: typeof import('../server/services/copilotGateway').CopilotGateway;
let AdaptiveAnalyticsEngine: typeof import('../server/services/adaptiveAnalyticsEngine').AdaptiveAnalyticsEngine;
let clearAnalyticsCache: typeof import('../server/services/adaptiveAnalyticsEngine').clearAnalyticsCache;
let generateWeeklyExam: typeof import('../server/services/achieversService').generateWeeklyExam;

let studentToken = '';
let studentId = '';
let adminToken = '';

beforeAll(async () => {
  process.env.LEARNCO_DB_FILE = join(mkdtempSync(join(tmpdir(), 'learnco-audit-verif-')), 'db.json');
  const server = await import('../server');
  Database = (await import('../server/db')).Database;
  AiGateway = (await import('../server/services/aiGateway')).AiGateway;
  AiResponseCache = (await import('../server/services/aiResponseCache')).AiResponseCache;
  CopilotGateway = (await import('../server/services/copilotGateway')).CopilotGateway;
  const analyticsMod = await import('../server/services/adaptiveAnalyticsEngine');
  AdaptiveAnalyticsEngine = analyticsMod.AdaptiveAnalyticsEngine;
  clearAnalyticsCache = analyticsMod.clearAnalyticsCache;
  generateWeeklyExam = (await import('../server/services/achieversService')).generateWeeklyExam;

  app = await server.createApp();

  const signup = await request(app)
    .post('/api/auth/signup')
    .send({ email: 'student.auditverif@learnco.test', password: 'Password123!', fullName: 'Audit Verif Student' });
  expect(signup.status).toBe(201);
  studentToken = signup.body.token;
  studentId = signup.body.user.id;

  mocks.verifyIdToken.mockResolvedValueOnce({
    uid: 'owner-audit-verif',
    email: OWNER_EMAIL,
    email_verified: true,
    firebase: { sign_in_provider: 'google.com' },
  });
  const adminLogin = await request(app)
    .post('/api/auth/google')
    .send({ email: OWNER_EMAIL, idToken: 'verified-admin-audit-verif', intent: 'auto' });
  expect(adminLogin.status).toBe(200);
  adminToken = adminLogin.body.token;
});

beforeEach(async () => {
  mocks.enableStreamMock = true;
  mocks.generateContent.mockReset();
  mocks.generateContentStream.mockReset();
  await AiResponseCache.clearAll();
  clearAnalyticsCache();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('Complete Audit & Optimization Regression Suite', () => {
  it('1. streams tokens live via CopilotGateway.generateStream, supports abort signals, and falls back when streaming is unavailable', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-stream-key-123');

    // A) Real token-by-token streaming
    mocks.generateContentStream.mockImplementationOnce(async () => ({
      async *[Symbol.asyncIterator]() {
        yield { text: 'First ' };
        yield { text: 'second ' };
        yield { text: 'chunk.', usageMetadata: { promptTokenCount: 25, candidatesTokenCount: 12 } };
      },
    }));

    const chunks: string[] = [];
    const controller = new AbortController();
    const res1 = await CopilotGateway.generateStream(
      {
        userId: studentId,
        prompt: 'Explain conservation of angular momentum briefly.',
        mode: 'conceptual_explainer',
      },
      {
        onToken: (tok) => chunks.push(tok),
        signal: controller.signal,
      }
    );

    expect(chunks).toEqual(['First ', 'second ', 'chunk.']);
    expect(res1.reply).toBe('First second chunk.');

    // B) Abort cancellation mid-stream stops further token callbacks
    const abortCtrl = new AbortController();
    mocks.generateContentStream.mockImplementationOnce(async () => ({
      async *[Symbol.asyncIterator]() {
        yield { text: 'Alpha ' };
        abortCtrl.abort();
        yield { text: 'Beta (should not emit)' };
      },
    }));

    const abortedChunks: string[] = [];
    await CopilotGateway.generateStream(
      {
        userId: studentId,
        prompt: 'Explain Doppler effect in unique wording 84729.',
        mode: 'conceptual_explainer',
      },
      {
        onToken: (tok) => abortedChunks.push(tok),
        signal: abortCtrl.signal,
      }
    );
    expect(abortedChunks).toEqual(['Alpha ']);

    // C) Falls back seamlessly to generateContent when generateContentStream is unavailable
    mocks.enableStreamMock = false;
    vi.stubEnv('GEMINI_API_KEY', 'test-stream-fallback-key-456');
    mocks.generateContent.mockResolvedValueOnce({
      text: 'Non-stream fallback answer.',
      usageMetadata: { promptTokenCount: 18, candidatesTokenCount: 9 },
    });
    const fallbackChunks: string[] = [];
    const resFallback = await CopilotGateway.generateStream(
      {
        userId: studentId,
        prompt: 'State Archimedes principle cleanly 99213.',
        mode: 'conceptual_explainer',
      },
      {
        onToken: (tok) => fallbackChunks.push(tok),
      }
    );
    expect(fallbackChunks).toEqual(['Non-stream fallback answer.']);
    expect(resFallback.reply).toBe('Non-stream fallback answer.');
  });

  it('2. coalesces concurrent identical AiGateway requests into one upstream model call', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-coalesce-key-123');

    let resolveModel!: (val: any) => void;
    mocks.generateContent.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveModel = resolve;
        })
    );

    const reqParams = {
      userId: studentId,
      feature: 'ai_doubt_solver' as const,
      prompt: 'State Gauss Law of Electrostatics concisely.',
      cacheScope: { subject: 'physics', difficulty: 'intermediate', isPrivate: false },
    };

    const p1 = AiGateway.generateText(reqParams);
    const p2 = AiGateway.generateText(reqParams);

    // Wait a tick so the first call has entered the model invocation
    await new Promise((r) => setTimeout(r, 20));
    expect(mocks.generateContent).toHaveBeenCalledTimes(1);

    resolveModel({
      text: 'The net electric flux out of any closed surface equals enclosed charge divided by epsilon_0.',
      usageMetadata: { promptTokenCount: 30, candidatesTokenCount: 22 },
    });

    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1.text).toContain('electric flux');
    expect(r2.text).toBe(r1.text);
    expect(mocks.generateContent).toHaveBeenCalledTimes(1);
  });

  it('3. routes weekly exam generation with expanded output token budget and resilient JSON extraction', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-weekly-exam-key-123');

    mocks.generateContent.mockResolvedValueOnce({
      text:
        'Here is your exam:\n```json\n' +
        JSON.stringify({
          questions: [
            {
              id: 'w-1',
              prompt: 'What is the curl of a conservative vector field?',
              options: ['Zero vector', 'Divergence', 'Gradient', 'Laplacian'],
              correctIndex: 0,
              explanation: 'The curl of any gradient field vanishes identically.',
              topic: 'Vector Calculus',
            },
          ],
        }) +
        '\n```',
      usageMetadata: { promptTokenCount: 80, candidatesTokenCount: 150 },
    });

    const examResult = await generateWeeklyExam(studentId, 'Vector Calculus');
    const examQuestions = examResult.globalState.activeWeeklyExam?.questions || [];
    expect(examQuestions).toHaveLength(1);
    expect(examQuestions[0].prompt).toContain('curl');

    const callArg = mocks.generateContent.mock.calls[0]?.[0];
    expect(callArg?.config?.maxOutputTokens).toBeGreaterThanOrEqual(16384);
  });

  it('4. routes learner-to-mentor messages to the mentor userId even when learner also holds a mentor profile', async () => {
    // Sign up learner & mentor accounts
    const learnerSignup = await request(app)
      .post('/api/auth/signup')
      .send({ email: 'msg.learner@learnco.test', password: 'Password123!', fullName: 'Msg Learner' });
    const mentorSignup = await request(app)
      .post('/api/auth/signup')
      .send({ email: 'msg.mentor@learnco.test', password: 'Password123!', fullName: 'Dr. Msg Mentor' });

    const learnerUserId = learnerSignup.body.user.id;
    const mentorUserId = mentorSignup.body.user.id;

    // Learner submits application and gets approved too (edge case: learner has a mentor profile of their own!)
    const lApply = await request(app)
      .post('/api/mentorship/applications')
      .set('Authorization', `Bearer ${learnerSignup.body.token}`)
      .send({
        fullName: 'Msg Learner',
        degree: 'B.S. Physics',
        institution: 'Test Academy',
        subjectId: 'physics',
        experienceYears: 2,
        capacity: 3,
        hourlyRate: 0,
        bio: 'Teaching assistant for introductory mechanics.',
      });
    await request(app)
      .post(`/api/mentorship/applications/${lApply.body.application.id}/decision`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'APPROVE', note: 'Approved' });

    // Mentor user gets approved
    const mApply = await request(app)
      .post('/api/mentorship/applications')
      .set('Authorization', `Bearer ${mentorSignup.body.token}`)
      .send({
        fullName: 'Dr. Msg Mentor',
        degree: 'Ph.D. Physics',
        institution: 'State University',
        subjectId: 'physics',
        experienceYears: 7,
        capacity: 5,
        hourlyRate: 0,
        bio: 'Electrodynamics and analytical mechanics mentor.',
      });
    const mApprove = await request(app)
      .post(`/api/mentorship/applications/${mApply.body.application.id}/decision`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'APPROVE', note: 'Approved' });
    const targetMentorId = mApprove.body.mentorProfile.id;

    // Learner requests mentorship with Dr. Msg Mentor and mentor accepts
    const reqRes = await request(app)
      .post('/api/mentorship/requests')
      .set('Authorization', `Bearer ${learnerSignup.body.token}`)
      .send({
        mentorId: targetMentorId,
        subjectId: 'physics',
        targetTrack: 'jee_advanced',
        learnerEmail: 'msg.learner@learnco.test',
        goalDescription: 'Master Lagrangian mechanics and Poisson brackets.',
        initialMessage: 'Hello Professor!',
        preferredCadence: 'weekly',
      });
    expect(reqRes.status).toBe(201);

    const acceptRes = await request(app)
      .post(`/api/mentorship/requests/${reqRes.body.request.id}/respond`)
      .set('Authorization', `Bearer ${mentorSignup.body.token}`)
      .send({ action: 'ACCEPT' });
    expect(acceptRes.status).toBe(200);
    const relId = acceptRes.body.relationship.id;

    const msg = Database.addMentorshipMessage(learnerUserId, relId, {
      content: 'Question about generalized momenta.',
    });
    expect(msg).not.toBeNull();
    expect(msg!.senderId).toBe(learnerUserId);
    expect(msg!.senderRole).toBe('learner');
    expect(msg!.recipientId).toBe(mentorUserId);
    expect(msg!.recipientId).not.toBe(targetMentorId);
  });

  it('5. computes AdaptiveAnalyticsEngine.getDashboard in a single attempt/mastery pass', () => {
    const attemptsSpy = vi.spyOn(Database, 'getUserAttempts');
    const masterySpy = vi.spyOn(AdaptiveAnalyticsEngine, 'calculateConceptMasteries');

    const dash = AdaptiveAnalyticsEngine.getDashboard(studentId);
    expect(dash.masteryList.length).toBeGreaterThan(0);
    expect(attemptsSpy).toHaveBeenCalledTimes(1);
    expect(masterySpy).toHaveBeenCalledTimes(1);
  });

  it('6. rejects non-http(s) webhook URLs while permitting valid https destinations', async () => {
    const jsRes = await request(app)
      .post('/api/analytics/webhook-config')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ enabled: true, webhookUrl: 'javascript:alert(1)', channelName: 'bad' });
    expect(jsRes.status).toBe(400);

    const ftpRes = await request(app)
      .post('/api/analytics/webhook-config')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ enabled: true, webhookUrl: 'ftp://internal.example.org/hook', channelName: 'bad' });
    expect(ftpRes.status).toBe(400);

    const credRes = await request(app)
      .post('/api/analytics/webhook-config')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ enabled: true, webhookUrl: 'https://admin:secret@hooks.example.com/learnco', channelName: 'bad' });
    expect(credRes.status).toBe(400);

    const metaRes = await request(app)
      .post('/api/analytics/webhook-config')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ enabled: true, webhookUrl: 'http://169.254.169.254/latest/meta-data/', channelName: 'bad' });
    expect(metaRes.status).toBe(400);

    const okRes = await request(app)
      .post('/api/analytics/webhook-config')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ enabled: true, webhookUrl: 'https://hooks.example.com/learnco', channelName: 'ops' });
    expect(okRes.status).toBe(200);
    expect(okRes.body.config.webhookUrl).toBe('https://hooks.example.com/learnco');
  });
});
