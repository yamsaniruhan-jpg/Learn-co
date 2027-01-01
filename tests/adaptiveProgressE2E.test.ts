import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { MASTER_QUESTION_BANK } from '../server/data/questionBankData';

let app: Express;

beforeAll(async () => {
  process.env.FIREBASE_ADMIN_DISABLED = 'true';
  process.env.GEMINI_API_KEY = '';
  app = await (await import('../server')).createApp();
}, 60_000);

afterAll(() => {
  delete process.env.FIREBASE_ADMIN_DISABLED;
  delete process.env.GEMINI_API_KEY;
});

async function signup(label: string) {
  const response = await request(app).post('/api/auth/signup').send({
    email: `adaptive-e2e-${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`,
    password: 'Password123',
    fullName: 'Adaptive Progress E2E Learner',
  });
  expect(response.status).toBe(201);
  expect(response.body.token).toEqual(expect.any(String));
  return { token: response.body.token as string, userId: response.body.user.id as string };
}

describe('Adaptive learning progress E2E', () => {
  it('records a bank-graded attempt and reflects it in mastery, trends and next actions', async () => {
    const learner = await signup('owner');
    const auth = { Authorization: `Bearer ${learner.token}` };
    const question = MASTER_QUESTION_BANK.find((item) =>
      typeof item.correctAnswer === 'string' && item.subjectId === 'math'
    );
    expect(question).toBeDefined();

    const submitted = await request(app).post('/api/practice/submit-attempt').set(auth).send({
      attemptId: `adaptive-${Date.now()}`,
      questionId: question!.id,
      subjectId: question!.subjectId,
      selectedAnswer: question!.correctAnswer,
      isCorrect: true,
      solvingTimeSeconds: 35,
      hintsRevealedCount: 0,
    });
    expect(submitted.status).toBe(200);
    expect(submitted.body.success).toBe(true);

    const history = await request(app).get('/api/practice/history').set(auth);
    expect(history.status).toBe(200);
    expect(history.body.attempts.some((attempt: { questionId: string }) => attempt.questionId === question!.id)).toBe(true);

    const mastery = await request(app).get('/api/analytics/mastery?subject=math').set(auth);
    expect(mastery.status).toBe(200);
    expect(mastery.body.data.some((item: { conceptId: string; attemptsCount: number }) =>
      item.conceptId === question!.conceptId && item.attemptsCount >= 1
    )).toBe(true);

    const trends = await request(app).get('/api/analytics/trends').set(auth);
    expect(trends.status).toBe(200);
    expect(Array.isArray(trends.body.data.daily)).toBe(true);
    expect(trends.body.data.daily.some((point: { questionsSolved: number }) => point.questionsSolved >= 1)).toBe(true);

    const actions = await request(app).get('/api/analytics/next-best-actions').set(auth);
    expect(actions.status).toBe(200);
    expect(Array.isArray(actions.body.data)).toBe(true);
  });

  it('keeps practice history isolated between authenticated learners', async () => {
    const first = await signup('first');
    const second = await signup('second');
    const question = MASTER_QUESTION_BANK.find((item) => typeof item.correctAnswer === 'string');
    expect(question).toBeDefined();

    const submitted = await request(app).post('/api/practice/submit-attempt')
      .set({ Authorization: `Bearer ${first.token}` })
      .send({
        attemptId: `isolation-${Date.now()}`,
        questionId: question!.id,
        subjectId: question!.subjectId,
        selectedAnswer: question!.correctAnswer,
        isCorrect: true,
      });
    expect(submitted.status).toBe(200);

    const firstHistory = await request(app).get('/api/practice/history')
      .set({ Authorization: `Bearer ${first.token}` });
    const secondHistory = await request(app).get('/api/practice/history')
      .set({ Authorization: `Bearer ${second.token}` });
    expect(firstHistory.body.attempts.some((attempt: { questionId: string }) => attempt.questionId === question!.id)).toBe(true);
    expect(secondHistory.body.attempts.some((attempt: { questionId: string }) => attempt.questionId === question!.id)).toBe(false);
  });
});
