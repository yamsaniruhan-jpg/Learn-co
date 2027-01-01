import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { Database } from '../server/db';
import { MASTER_QUESTION_BANK } from '../server/data/questionBankData';

let app: Express;

beforeAll(async () => {
  vi.stubEnv('FIREBASE_ADMIN_DISABLED', 'true');
  vi.stubEnv('GEMINI_API_KEY', '');
  app = await (await import('../server')).createApp();
}, 60_000);

afterAll(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

async function createContestUser() {
  const response = await request(app).post('/api/auth/signup').send({
    email: `contest-e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`,
    password: 'Password123',
    fullName: 'Timed Assessment E2E Learner',
  });
  expect(response.status).toBe(201);
  return { token: response.body.token as string, userId: response.body.user.id as string };
}

describe('Timed assessment lifecycle', () => {
  it('starts, submits, persists and prevents replay of a timed contest', async () => {
    const { token, userId } = await createContestUser();
    const auth = { Authorization: `Bearer ${token}` };
    const started = await request(app).post('/api/learning/contest/start').set(auth).send({
      track: 'icho', questionCount: 5, durationMinutes: 30,
    });
    expect(started.status).toBe(200);
    expect(started.body.durationSeconds).toBe(1800);
    expect(started.body.questions).toHaveLength(5);
    expect(started.body.questions.every((q: Record<string, unknown>) =>
      !('correctAnswer' in q) && !('stepByStepSolution' in q)
    )).toBe(true);

    const storedContest = Database.getLearningContest(started.body.contestId);
    expect(storedContest?.status).toBe('active');
    expect(storedContest?.userId).toBe(userId);
    const activeLookup = await request(app).get('/api/learning/contest/active').set(auth);
    expect(activeLookup.status).toBe(200);
    expect(activeLookup.body.contestId).toBe(started.body.contestId);
    const resumed = await request(app).get(`/api/learning/contest/${started.body.contestId}`).set(auth);
    expect(resumed.status).toBe(200);
    expect(resumed.body.questions).toHaveLength(5);
    expect(resumed.body.questions.every((q: Record<string, unknown>) =>
      !('correctAnswer' in q) && !('stepByStepSolution' in q)
    )).toBe(true);

    const intruder = await createContestUser();
    const intruderSubmit = await request(app).post('/api/learning/contest/submit')
      .set({ Authorization: `Bearer ${intruder.token}` })
      .send({ contestId: started.body.contestId, answers: {} });
    expect(intruderSubmit.status).toBe(403);

    const firstId = started.body.questions[0].id as string;
    const source = MASTER_QUESTION_BANK.find((q) => q.id === firstId);
    expect(source).toBeDefined();
    const submitted = await request(app).post('/api/learning/contest/submit').set(auth).send({
      contestId: started.body.contestId,
      answers: { [firstId]: source!.correctAnswer },
      timeSpentSeconds: 12,
    });
    expect(submitted.status).toBe(200);
    expect(submitted.body.totalQuestions).toBe(5);
    expect(submitted.body.correctCount).toBe(1);
    expect(submitted.body.reviews).toHaveLength(5);
    expect(Database.getUserAttempts(userId).some((attempt) => attempt.questionId === firstId)).toBe(true);

    const replay = await request(app).post('/api/learning/contest/submit').set(auth).send({
      contestId: started.body.contestId, answers: {},
    });
    expect(replay.status).toBe(404);
    expect(Database.getLearningContest(started.body.contestId)?.status).toBe('submitted');
  });

  it('rejects submission after the server-side deadline', async () => {
    const { token } = await createContestUser();
    const auth = { Authorization: `Bearer ${token}` };
    const started = await request(app).post('/api/learning/contest/start').set(auth).send({
      track: 'icho', questionCount: 5, durationMinutes: 10,
    });
    expect(started.status).toBe(200);

    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 11 * 60 * 1000);
    const expired = await request(app).post('/api/learning/contest/submit').set(auth).send({
      contestId: started.body.contestId, answers: {},
    });
    expect(expired.status).toBe(410);
    expect(expired.body.code).toBe('CONTEST_EXPIRED');
    vi.useRealTimers();
  });
});
