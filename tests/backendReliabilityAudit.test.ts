import { beforeAll, describe, expect, it, vi } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import type { Express } from 'express';

const mocks = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
}));

vi.mock('../server/services/firebaseAdmin', () => ({
  adminAuth: { verifyIdToken: mocks.verifyIdToken },
  adminDb: null,
}));

const OWNER_EMAIL = 'yamsaniruhan@gmail.com';
let app: Express;
let dbFilePath = '';
let Database: typeof import('../server/db').Database;
let loadDbFromDisk: typeof import('../server/db').loadDbFromDisk;
let flushDbSync: typeof import('../server/db').flushDbSync;
let RagEngine: typeof import('../server/services/ragEngine').RagEngine;
let isPublicHostname: typeof import('../server/services/documentExtraction').isPublicHostname;
let sanitizePublicUrl: typeof import('../server/services/amiService').sanitizePublicUrl;

let userAToken = '';
let userAId = '';
let userBToken = '';
let adminToken = '';

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  dbFilePath = join(mkdtempSync(join(tmpdir(), 'learnco-backend-audit-')), 'db.json');
  process.env.LEARNCO_DB_FILE = dbFilePath;

  const serverMod = await import('../server');
  const dbMod = await import('../server/db');
  Database = dbMod.Database;
  loadDbFromDisk = dbMod.loadDbFromDisk;
  flushDbSync = dbMod.flushDbSync;
  RagEngine = (await import('../server/services/ragEngine')).RagEngine;
  isPublicHostname = (await import('../server/services/documentExtraction')).isPublicHostname;
  sanitizePublicUrl = (await import('../server/services/amiService')).sanitizePublicUrl;

  app = await serverMod.createApp();

  const signupA = await request(app).post('/api/auth/signup').send({
    email: `audit-a-${Date.now()}@example.test`,
    password: 'Password123!',
    fullName: 'Audit Student A',
  });
  expect(signupA.status).toBe(201);
  userAToken = signupA.body.token;
  userAId = signupA.body.user.id;

  const signupB = await request(app).post('/api/auth/signup').send({
    email: `audit-b-${Date.now()}@example.test`,
    password: 'Password123!',
    fullName: 'Audit Student B',
  });
  expect(signupB.status).toBe(201);
  userBToken = signupB.body.token;

  mocks.verifyIdToken.mockResolvedValueOnce({
    uid: 'owner-backend-audit',
    email: OWNER_EMAIL,
    email_verified: true,
    firebase: { sign_in_provider: 'google.com' },
  });
  const adminRes = await request(app)
    .post('/api/auth/google')
    .send({ email: OWNER_EMAIL, idToken: 'verified-owner-backend-audit', intent: 'auto' });
  expect(adminRes.status).toBe(200);
  adminToken = adminRes.body.token;
}, 60_000);

describe('Backend & API Reliability regression audit', () => {
  it('prevents double-submit race on POST /api/learning/contest/submit', async () => {
    const startRes = await request(app)
      .post('/api/learning/contest/start')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ track: 'mixed', questionCount: 5, durationMinutes: 20 });
    expect(startRes.status).toBe(200);
    const contestId = startRes.body.contestId;

    const answers: Record<string, string> = {};
    for (const q of startRes.body.questions) {
      answers[q.id] = Array.isArray(q.options) && q.options[0] ? q.options[0] : 'A';
    }

    const [first, second] = await Promise.all([
      request(app)
        .post('/api/learning/contest/submit')
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ contestId, answers, timeSpentSeconds: 90 }),
      request(app)
        .post('/api/learning/contest/submit')
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ contestId, answers, timeSpentSeconds: 90 }),
    ]);

    const statuses = [first.status, second.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 404]);
  });

  it('prevents double-submit race on POST /api/gamification/mystery-challenge/submit', async () => {
    const startRes = await request(app)
      .post('/api/gamification/mystery-challenge/start')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({});
    expect(startRes.status).toBe(200);
    const challengeId = startRes.body.challengeId;

    const [first, second] = await Promise.all([
      request(app)
        .post('/api/gamification/mystery-challenge/submit')
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ challengeId, answers: {} }),
      request(app)
        .post('/api/gamification/mystery-challenge/submit')
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ challengeId, answers: {} }),
    ]);

    const statuses = [first.status, second.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 404]);
  });

  it('accepts >100KB avatar uploads and rejects unsafe avatar schemes or non-string payloads', async () => {
    const largeImage = `data:image/png;base64,${'A'.repeat(220_000)}`;
    const okRes = await request(app)
      .post('/api/user/avatar')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ imageData: largeImage });
    expect(okRes.status).toBe(200);
    expect(okRes.body.success).toBe(true);

    const badTypeRes = await request(app)
      .post('/api/user/avatar')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ imageData: { nested: true } });
    expect(badTypeRes.status).toBe(400);

    const badSchemeRes = await request(app)
      .post('/api/user/avatar')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ avatarUrl: 'javascript:alert(1)' });
    expect(badSchemeRes.status).toBe(400);
  });

  it('validates user profile, settings, notes, and flashcard SM-2 review inputs cleanly', async () => {
    const badProfile = await request(app)
      .put('/api/user/profile')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ fullName: 12345 });
    expect(badProfile.status).toBe(400);

    const badSettings = await request(app)
      .put('/api/user/settings')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ theme: 'invalid-theme' });
    expect(badSettings.status).toBe(400);

    const badNote = await request(app)
      .post('/api/user/notes')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ title: { raw: true }, markdownNotes: 'Valid body' });
    expect(badNote.status).toBe(400);

    const cardCreate = await request(app)
      .post('/api/user/flashcards')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ front: 'Derivative of sin(x)', back: 'cos(x)', subjectId: 'math' });
    expect(cardCreate.status).toBe(201);
    const cardId = cardCreate.body.flashcard.id;

    const badReview = await request(app)
      .post(`/api/user/flashcards/${cardId}/review`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ quality: 'invalid-quality' });
    expect(badReview.status).toBe(400);

    const outOfRangeReview = await request(app)
      .post(`/api/user/flashcards/${cardId}/review`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ quality: 99 });
    expect(outOfRangeReview.status).toBe(400);
  });

  it('keeps Database.getLeaderboard read-only without synthesizing phantom user accounts', () => {
    const db = Database.getDb();
    db.profiles['orphan-profile-only'] = {
      id: 'prof-orphan',
      userId: 'orphan-profile-only',
      email: 'orphan@example.test',
      fullName: 'Orphan Profile',
      displayName: 'Orphan Profile',
      avatarUrl: '/avatar.png',
      educationLevel: '',
      targetExam: '',
      targetScore: '',
      examDate: '',
      subjects: ['math'],
      learningGoals: [],
      preferredStudyTimeMinutes: 30,
      studyTimeMinutesThisWeek: 0,
      role: 'student',
      onboardingStatus: 'NOT_STARTED',
      timezone: 'UTC',
      joinedDate: '2026-01-01',
    };

    const userCountBefore = Object.keys(db.users).length;
    const entries = Database.getLeaderboard(userAId, 'all_time');
    const userCountAfter = Object.keys(db.users).length;

    expect(userCountAfter).toBe(userCountBefore);
    expect(db.users['orphan-profile-only']).toBeUndefined();
    expect(entries.some((e) => e.userId === 'orphan-profile-only')).toBe(true);

    delete db.profiles['orphan-profile-only'];
  });

  it('enforces planner validation, blocks cross-user task IDOR in sessions, and persists across restart', async () => {
    const badPlan = await request(app)
      .post('/api/planner/plan')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({});
    expect(badPlan.status).toBe(400);

    const createTaskA = await request(app)
      .post('/api/planner/tasks')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ title: 'Calculus Practice Block', subjectId: 'math', scheduledDate: '2026-05-01' });
    expect(createTaskA.status).toBe(201);
    const taskAId = createTaskA.body.task.id;

    const badReschedule = await request(app)
      .post(`/api/planner/tasks/${taskAId}/reschedule`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ newDate: 'tomorrow' });
    expect(badReschedule.status).toBe(400);

    // User B cannot attach User A's task to User B's study session
    const crossStart = await request(app)
      .post('/api/planner/sessions/start')
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ taskId: taskAId, title: 'Hijack Attempt', subjectId: 'math' });
    expect(crossStart.status).toBe(404);
    expect(Database.getTask(userAId, taskAId)?.status).toBe('NOT_STARTED');

    // User A starts and completes their own study session
    const xpBefore = Database.getGamification(userAId)?.xp || 0;
    const ownStart = await request(app)
      .post('/api/planner/sessions/start')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ taskId: taskAId, title: 'Calculus Deep Work', subjectId: 'math' });
    expect(ownStart.status).toBe(201);

    const ownStop = await request(app)
      .post('/api/planner/sessions/stop')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ sessionId: ownStart.body.sessionId, durationSeconds: 600, completed: true });
    expect(ownStop.status).toBe(200);
    expect(ownStop.body.task?.status).toBe('COMPLETED');
    expect((Database.getGamification(userAId)?.xp || 0)).toBeGreaterThan(xpBefore);

    // Verify planner task & session completion survive disk reload
    flushDbSync();
    loadDbFromDisk();
    expect(Database.getTask(userAId, taskAId)?.status).toBe('COMPLETED');
  });

  it('blocks SSRF bypass variants (IPv4-mapped IPv6, CGNAT, integer IP, embedded credentials)', async () => {
    const bypassTargets = [
      'http://[::ffff:127.0.0.1]/hook',
      'http://100.64.0.1/hook',
      'http://2130706433/hook',
      'http://api.localhost/hook',
    ];

    for (const webhookUrl of bypassTargets) {
      const res = await request(app)
        .post('/api/analytics/webhook-config')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ enabled: true, webhookUrl, channelName: 'sec-test' });
      expect(res.status, `Expected 400 for ${webhookUrl}`).toBe(400);
    }

    expect(isPublicHostname('example.com')).toBe(true);
    expect(isPublicHostname('::ffff:127.0.0.1')).toBe(false);
    expect(isPublicHostname('100.64.0.1')).toBe(false);
    expect(sanitizePublicUrl('https://user:pass@example.com/resource')).toBeNull();
    expect(sanitizePublicUrl('https://example.com/study-guide')).toBe('https://example.com/study-guide');
  });

  it('bounds RagEngine chunking, Copilot feedback IDs/ratings, and analytics metadata payloads', async () => {
    const chunks = RagEngine.chunkText('Hamiltonian mechanics conservation invariant. '.repeat(8), 50, 100);
    expect(chunks.length).toBeGreaterThan(0);

    const badDocRes = await request(app)
      .post('/api/copilot/feedback')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ messageId: '../../etc/passwd', rating: 'up' });
    expect(badDocRes.status).toBe(400);

    const badRatingRes = await request(app)
      .post('/api/copilot/feedback')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ messageId: 'msg-12345', rating: 'arbitrary-value' });
    expect(badRatingRes.status).toBe(400);

    const oversizedMeta = await request(app)
      .post('/api/analytics/logs')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        category: 'LEARNING',
        action: 'TEST',
        details: 'Oversized metadata check',
        metadata: { blob: 'x'.repeat(5000) },
      });
    expect(oversizedMeta.status).toBe(400);
  });

  it('validates Achievers actions, flashcard review quality, Mentorship booking, and AMI routes', async () => {
    const badStat = await request(app)
      .post('/api/achievers/allocate-stat')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ stat: 'luck' });
    expect(badStat.status).toBe(400);

    const badConsumable = await request(app)
      .post('/api/achievers/consumable/use')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ consumableId: 'nonexistent-item' });
    expect(badConsumable.status).toBe(400);

    const badGoalAction = await request(app)
      .post('/api/achievers/goals')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ action: 'unknown-op' });
    expect(badGoalAction.status).toBe(400);

    const badCardQuality = await request(app)
      .post('/api/achievers/flashcards')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ action: 'review', id: 'fc-any', quality: 'bad' });
    expect(badCardQuality.status).toBe(400);

    const badExamAnswers = await request(app)
      .post('/api/achievers/weekly/submit-exam')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ answers: ['bad-array'] });
    expect(badExamAnswers.status).toBe(400);

    const badBooking = await request(app)
      .post('/api/mentorship/book-session')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ topic: 'Linear Algebra' });
    expect(badBooking.status).toBe(400);

    const badWeather = await request(app)
      .get('/api/ami/weather?lat=199&lon=10');
    expect(badWeather.status).toBe(400);

    const badWorkflowUpdate = await request(app)
      .put('/api/ami/workflows/wf-does-not-exist')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ steps: 'not-an-array' });
    expect(badWorkflowUpdate.status).toBe(400);
  });
});
