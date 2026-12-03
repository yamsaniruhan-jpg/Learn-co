import { beforeAll, describe, expect, it, vi } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { createRequire } from 'node:module';
import type { Express } from 'express';

vi.mock('../server/services/firebaseAdmin', () => ({ adminAuth: null, adminDb: null }));

let app: Express;
let token: string;
let userId: string;
let optOutId: string;
let optOutToken: string;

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
  process.env.FIREBASE_ADMIN_DISABLED = 'true';
  process.env.LEARNCO_DB_FILE = join(mkdtempSync(join(tmpdir(), 'learnco-p5-probe-')), 'db.json');
  app = await (await import('../server')).createApp();
  const { Database } = await import('../server/db');
  createRequire(import.meta.url)('../middleware/auth').setSessionResolver((value: string) => Database.getSessionUser(value));
  const first = await signup('p5-first');
  token = first.token;
  userId = first.user.id;
  const optOut = await signup('p5-optout');
  optOutId = optOut.user.id;
  optOutToken = optOut.token;
  const settings = await request(app)
    .put('/api/user/settings')
    .set('Authorization', `Bearer ${optOutToken}`)
    .send({ privacy: { leaderboardVisibility: false } });
  expect(settings.status).toBe(200);
});

describe('P5 authority probes', () => {
  it('does not accept a client-invented contest when no server contest exists', async () => {
    const res = await request(app)
      .post('/api/learning/contest/submit')
      .set('Authorization', `Bearer ${token}`)
      .send({
        contestId: 'forged-contest',
        track: 'ipho',
        questionIds: ['q-phys-we-01'],
        answers: { 'q-phys-we-01': '120 J' },
        timeSpentSeconds: 60,
      });
    console.log('forged contest', res.status, JSON.stringify(res.body).slice(0, 300));
    expect([400, 403, 404]).toContain(res.status);
    const profile = await request(app).get('/api/user/profile').set('Authorization', `Bearer ${token}`);
    expect(profile.body.gamification.xp).toBe(0);
  });

  it('does not award XP to an unverified client-self-graded question', async () => {
    const res = await request(app)
      .post('/api/practice/submit-attempt')
      .set('Authorization', `Bearer ${token}`)
      .send({
        attemptId: `p5-unverified-${Date.now()}`,
        questionId: 'client-invented-question',
        subjectId: 'math',
        isCorrect: true,
        selectedAnswer: 'whatever',
        correctAnswer: 'whatever',
        questionText: 'Client claims this is correct',
      });
    console.log('unverified attempt', res.status, JSON.stringify({
      xp: res.body.xpEarned,
      verification: res.body.verification,
      correct: res.body.isCorrect,
    }));
    expect(res.status).toBe(200);
    expect(res.body.verification).toBe('unverified');
    expect(res.body.xpEarned).toBe(0);
  });

  it('does not expose an opted-out user through legacy gamification leaderboard', async () => {
    const res = await request(app)
      .get('/api/gamification/leaderboard?limit=100')
      .set('Authorization', `Bearer ${token}`);
    console.log('legacy board', res.status, JSON.stringify(res.body).slice(0, 400));
    expect(res.status).toBe(200);
    const ids = (res.body.leaderboard || []).map((e: any) => e.uid);
    expect(ids).toContain(userId);
    expect(ids).not.toContain(optOutId);
  });
});

describe('P5 legacy progress persistence probes', () => {
  it('does not acknowledge lesson progress when no server store exists', async () => {
    const res = await request(app)
      .post('/api/learning/progress/course-calc-mastery/lesson/lesson-1')
      .set('Authorization', `Bearer ${token}`)
      .send({ completed: true, score: 100, minutesSpent: 5 });
    console.log('legacy progress', res.status, JSON.stringify(res.body));
    expect(res.status).toBe(503);
  });

  it('does not acknowledge a review for a card that was not persisted', async () => {
    const res = await request(app)
      .post('/api/learning/review-cards/not-a-card')
      .set('Authorization', `Bearer ${token}`)
      .send({ quality: 5 });
    console.log('legacy review', res.status, JSON.stringify(res.body));
    expect([404, 503]).toContain(res.status);
  });

  it('rejects an invalid review quality', async () => {
    const res = await request(app)
      .post('/api/learning/review-cards/not-a-card')
      .set('Authorization', `Bearer ${token}`)
      .send({ quality: 'perfect' });
    expect(res.status).toBe(400);
  });
});

describe('P5 marketplace authority probes', () => {
  it('does not award XP for an incorrect quiz answer with completed=true', async () => {
    const { Database } = await import('../server/db');
    const before = Database.getGamification(userId)!.xp;
    const res = await request(app)
      .post('/api/marketplace/progress/course-calc-mastery')
      .set('Authorization', `Bearer ${token}`)
      .send({ lessonId: 'calc-l1', completed: true, quizChoiceIndex: 0 });
    console.log('market wrong quiz', res.status, JSON.stringify({ correct: res.body.quizEvaluation?.correct, completed: res.body.progress?.completedLessonIds, xpDelta: Database.getGamification(userId)!.xp - before }));
    expect(res.status).toBe(200);
    expect(res.body.quizEvaluation.correct).toBe(false);
    expect(res.body.progress.completedLessonIds).not.toContain('calc-l1');
    expect(Database.getGamification(userId)!.xp).toBe(before);
  });

  it('does not award server XP for a correct quiz when a forged completion flag is supplied', async () => {
    const { Database } = await import('../server/db');
    const before = Database.getGamification(userId)!.xp;
    const res = await request(app)
      .post('/api/marketplace/progress/course-calc-mastery')
      .set('Authorization', `Bearer ${token}`)
      .send({ lessonId: 'calc-l1', completed: false, quizChoiceIndex: 2 });
    console.log('market completed false', res.status, JSON.stringify({ correct: res.body.quizEvaluation?.correct, completed: res.body.progress?.completedLessonIds, xpDelta: Database.getGamification(userId)!.xp - before }));
    expect(res.status).toBe(200);
    expect(res.body.progress.completedLessonIds).not.toContain('calc-l1');
    expect(Database.getGamification(userId)!.xp).toBe(before);
  });

  it('grants server XP once for a correctly graded marketplace lesson', async () => {
    const { Database } = await import('../server/db');
    const before = Database.getGamification(userId)!.xp;
    const res = await request(app)
      .post('/api/marketplace/progress/course-calc-mastery')
      .set('Authorization', `Bearer ${token}`)
      .send({ lessonId: 'calc-l2', completed: true, quizChoiceIndex: 2 });
    const after = Database.getGamification(userId)!.xp;
    console.log('market correct once', res.status, JSON.stringify({ correct: res.body.quizEvaluation?.correct, completed: res.body.progress?.completedLessonIds, xpDelta: after - before }));
    expect(res.status).toBe(200);
    expect(res.body.quizEvaluation.correct).toBe(true);
    expect(res.body.progress.completedLessonIds).toContain('calc-l2');
    expect(after - before).toBe(20);
  });
});

describe('P5 marketplace replay protection', () => {
  it('does not award again when a completed lesson is replayed or toggled', async () => {
    const { Database } = await import('../server/db');
    const before = Database.getGamification(userId)!.xp;

    const replay = await request(app)
      .post('/api/marketplace/progress/course-calc-mastery')
      .set('Authorization', `Bearer ${token}`)
      .send({ lessonId: 'calc-l2', completed: true, quizChoiceIndex: 2 });
    expect(replay.status).toBe(200);
    expect(replay.body.xpAwarded).toBe(0);

    const uncomplete = await request(app)
      .post('/api/marketplace/progress/course-calc-mastery')
      .set('Authorization', `Bearer ${token}`)
      .send({ lessonId: 'calc-l2', completed: false, quizChoiceIndex: 2 });
    expect(uncomplete.status).toBe(200);
    expect(uncomplete.body.xpAwarded).toBe(0);

    const completeAgain = await request(app)
      .post('/api/marketplace/progress/course-calc-mastery')
      .set('Authorization', `Bearer ${token}`)
      .send({ lessonId: 'calc-l2', completed: true, quizChoiceIndex: 2 });
    expect(completeAgain.status).toBe(200);
    expect(completeAgain.body.xpAwarded).toBe(0);
    expect(Database.getGamification(userId)!.xp).toBe(before);
  });
});
