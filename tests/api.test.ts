import { describe, it, expect, beforeAll, vi } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { sanitizeAndValidateOutput } from '../server/routes/creatorRoutes';

/**
 * HTTP-level smoke tests against the real Express app.
 *
 * The app is built lazily so the in-memory database and route modules are
 * initialised once per run. Vite middleware is skipped (NODE_ENV=test) so these
 * tests exercise the API only.
 */

let app: Express;
let token: string;

const UNIQUE_EMAIL = `apitest_${Date.now()}@learn.co`;
const PASSWORD = 'Str0ngPass!23';

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  const mod = await import('../server.js');
  app = await mod.createApp();

  const res = await request(app)
    .post('/api/auth/signup')
    .send({ email: UNIQUE_EMAIL, password: PASSWORD, fullName: 'API Test User' });

  expect(res.status).toBe(201);
  token = res.body.token;
}, 60_000);

describe('Creator Studio AI output integrity', () => {
  it('rejects quiz output with a missing or out-of-range answer key', () => {
    const invalid = {
      quiz: [{
        question: 'Which quantity is conserved?',
        options: ['Energy', 'Speed', 'Distance', 'Time'],
        correctIndex: 8,
        explanation: 'Energy is conserved in an isolated system.',
      }],
    };
    expect(() => sanitizeAndValidateOutput('quiz', invalid)).toThrow(/invalid answer key/i);
  });

  it('rejects quiz output with missing options instead of inventing placeholder answers', () => {
    const invalid = {
      quiz: [{
        question: 'What is acceleration?',
        options: ['Rate of change of velocity'],
        correctIndex: 0,
        explanation: 'Acceleration is the rate of change of velocity.',
      }],
    };
    expect(() => sanitizeAndValidateOutput('quiz', invalid)).toThrow(/four valid answer options/i);
  });

  it('rejects incomplete flashcards instead of filling in generic placeholder content', () => {
    expect(() => sanitizeAndValidateOutput('flashcards', {
      flashcards: [{ front: 'Define inertia.', back: '   ' }],
    })).toThrow(/flashcard back/i);
  });

  it('accepts a structurally valid quiz and preserves its answer key', () => {
    const result = sanitizeAndValidateOutput('quiz', {
      quiz: [{
        question: 'What is the SI unit of force?',
        options: ['Joule', 'Newton', 'Watt', 'Pascal'],
        correctIndex: 1,
        explanation: 'The SI unit of force is the newton.',
      }],
    });
    expect(result.quiz?.[0].correctIndex).toBe(1);
    expect(result.quiz?.[0].options).toHaveLength(4);
  });

  it('rejects non-object AI responses with a typed parse error', () => {
    expect(() => sanitizeAndValidateOutput('quiz', null)).toThrow(/invalid structured response/i);
  });
});

describe('Creator Studio source intake validation', () => {
  const auth = () => ({ Authorization: `Bearer ${token}` });

  it('rejects non-object source request bodies', async () => {
    const res = await request(app)
      .post('/api/creator/sources')
      .set(auth())
      .send(['invalid']);
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_SOURCE_REQUEST');
  });

  it('rejects non-string file payloads before quota reservation', async () => {
    const res = await request(app)
      .post('/api/creator/sources')
      .set(auth())
      .send({ sourceType: 'text', content: 42 });
    expect(res.status).toBe(400);
    expect(res.body.error).toContain('content must be a string');
  });

  it('rejects unsafe file size metadata', async () => {
    const res = await request(app)
      .post('/api/creator/sources')
      .set(auth())
      .send({ sourceType: 'text', content: 'Valid source text', fileSize: 1.5 });
    expect(res.status).toBe(400);
    expect(res.body.error).toContain('safe integer');
  });

  it('rejects non-string fileBase64 payloads', async () => {
    const res = await request(app)
      .post('/api/creator/sources')
      .set(auth())
      .send({ sourceType: 'pdf', fileBase64: { data: 'not-a-string' } });
    expect(res.status).toBe(400);
    expect(res.body.error).toContain('fileBase64 must be a string');
  });
});

describe('Omni Copilot conversation and request lifecycle', () => {
  const auth = () => ({ Authorization: `Bearer ${token}` });

  it('rejects overlong conversation titles instead of silently truncating them', async () => {
    const res = await request(app).post('/api/copilot/conversations').set(auth())
      .send({ title: 'x'.repeat(181) });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_CONVERSATION_TITLE');
  });

  it('rejects empty conversation updates', async () => {
    const created = await request(app).post('/api/copilot/conversations').set(auth())
      .send({ title: 'Lifecycle test conversation' });
    expect(created.status).toBe(201);

    const updated = await request(app).patch(`/api/copilot/conversations/${created.body.conversation.id}`)
      .set(auth()).send({});
    expect(updated.status).toBe(400);
    expect(updated.body.code).toBe('EMPTY_CONVERSATION_UPDATE');
  });

  it('rejects malformed idempotency keys before generation', async () => {
    const bodyKey = await request(app).post('/api/copilot/chat').set(auth())
      .send({ prompt: 'Explain photosynthesis', idempotencyKey: 'bad key' });
    expect(bodyKey.status).toBe(400);
    expect(bodyKey.body.code).toBe('INVALID_IDEMPOTENCY_KEY');

    const headerKey = await request(app).post('/api/copilot/stream').set(auth())
      .set('x-idempotency-key', 'x'.repeat(129))
      .send({ prompt: 'Explain photosynthesis' });
    expect(headerKey.status).toBe(400);
    expect(headerKey.body.code).toBe('INVALID_IDEMPOTENCY_KEY');
  });
});

describe('Omni Copilot reliability validation', () => {
  const auth = () => ({ Authorization: `Bearer ${token}` });

  it('rejects unsupported conversation modes and malformed conversation bodies', async () => {
    const invalidMode = await request(app).post('/api/copilot/conversations').set(auth())
      .send({ title: 'Study chat', mode: 'unrecognized_mode' });
    expect(invalidMode.status).toBe(400);
    expect(invalidMode.body.code).toBe('INVALID_CONVERSATION_OPTIONS');

    const invalidBody = await request(app).post('/api/copilot/conversations').set(auth()).send(['not', 'an', 'object']);
    expect(invalidBody.status).toBe(400);
    expect(invalidBody.body.code).toBe('INVALID_CONVERSATION_REQUEST');
  });

  it('rejects oversized conversation search input', async () => {
    const res = await request(app).get(`/api/copilot/conversations?search=${'x'.repeat(201)}`).set(auth());
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_CONVERSATION_SEARCH');
  });

  it('rejects malformed Copilot chat and stream options before generation', async () => {
    const chat = await request(app).post('/api/copilot/chat').set(auth())
      .send({ prompt: 'Explain vectors', mode: 'invalid_mode' });
    expect(chat.status).toBe(400);
    expect(chat.body.code).toBe('INVALID_COPILOT_OPTIONS');

    const stream = await request(app).post('/api/copilot/stream').set(auth())
      .send({ prompt: 'Explain vectors', context: [] });
    expect(stream.status).toBe(400);
    expect(stream.body.code).toBe('INVALID_COPILOT_OPTIONS');
  });

  it('rejects overlong Copilot prompts before quota reservation', async () => {
    const res = await request(app).post('/api/copilot/chat').set(auth())
      .send({ prompt: 'x'.repeat(12001) });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_COPILOT_PROMPT');
  });

  it('rejects non-object tool inputs', async () => {
    const res = await request(app).post('/api/copilot/tools/execute').set(auth())
      .send({ toolName: 'get_user_progress', toolInput: ['unexpected'] });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_COPILOT_TOOL_INPUT');
  });

  it('rejects malformed Copilot practice timing and metadata', async () => {
    const res = await request(app).post('/api/copilot/practice/submit').set(auth())
      .send({ questionId: 'q-test', subjectId: 'math', topic: 'Algebra', userAnswer: 'A', correctAnswer: 'A', timeSpentSeconds: '30' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_COPILOT_PRACTICE_TIME');
  });
});

describe('health & static', () => {
  it('reports healthy', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});

describe('authentication', () => {
  it('rejects signup without an email', async () => {
    const res = await request(app).post('/api/auth/signup').send({ password: PASSWORD });
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.status).toBeLessThan(500);
  });

  it('signs in with valid credentials', async () => {
    const res = await request(app).post('/api/auth/signin').send({ email: UNIQUE_EMAIL, password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
  });

  it('rejects an incorrect password', async () => {
    const res = await request(app).post('/api/auth/signin').send({ email: UNIQUE_EMAIL, password: 'wrong-password' });
    expect(res.status).toBe(401);
  });

  it('uses the same error for an unknown account and a wrong password', async () => {
    const unknown = await request(app).post('/api/auth/signin').send({ email: `missing-${Date.now()}@example.test`, password: 'wrong-password' });
    const wrong = await request(app).post('/api/auth/signin').send({ email: UNIQUE_EMAIL, password: 'wrong-password' });
    expect(unknown.status).toBe(401);
    expect(unknown.body).toEqual(wrong.body);
  });

  it('preserves leaderboard privacy across sign-in', async () => {
    const updated = await request(app).put('/api/user/settings').set('Authorization', `Bearer ${token}`).send({ privacy: { leaderboardVisibility: false } });
    expect(updated.status).toBe(200);
    const login = await request(app).post('/api/auth/signin').send({ email: UNIQUE_EMAIL, password: PASSWORD });
    expect(login.body.settings.privacy.leaderboardVisibility).toBe(false);
  });

  it('applies the reset password policy to new accounts', async () => {
    const res = await request(app).post('/api/auth/signup').send({ email: `weak-${Date.now()}@example.test`, password: 'abcdef', fullName: 'Test' });
    expect(res.status).toBe(400);
  });

  it('returns the session for a valid token', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(UNIQUE_EMAIL);
  });
});

describe('protected endpoints reject anonymous access', () => {
  const protectedPaths = [
    ['get', '/api/user/profile'],
    ['put', '/api/user/profile'],
    ['get', '/api/user/settings'],
    ['get', '/api/user/stats'],
    ['get', '/api/analytics/dashboard'],
    ['get', '/api/planner/overview'],
    ['get', '/api/gamification/profile'],
    ['get', '/api/creator/sources'],
    ['get', '/api/copilot/conversations'],
    ['get', '/api/practice/quota'],
    ['get', '/api/mentorship/my-sessions'],
  ] as const;

  it.each(protectedPaths)('%s %s → 401', async (method, path) => {
    const res = await (request(app) as any)[method](path);
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('does not leak a seeded account in a 401 body', async () => {
    const res = await request(app).get('/api/user/profile');
    expect(JSON.stringify(res.body)).not.toContain('alex@learn.co');
  });
});

describe('authorized workflows', () => {
  const auth = () => ({ Authorization: `Bearer ${token}` });

  it('returns the current profile', async () => {
    const res = await request(app).get('/api/user/profile').set(auth());
    expect(res.status).toBe(200);
    expect(res.body.profile.email).toBe(UNIQUE_EMAIL);
  });

  it('updates the profile', async () => {
    const res = await request(app)
      .put('/api/user/profile')
      .set(auth())
      .send({ fullName: 'Renamed User' });
    expect(res.status).toBe(200);
    expect(res.body.profile.fullName).toBe('Renamed User');
  });

  it('returns curriculum data', async () => {
    const res = await request(app).get('/api/learning/curriculum').set(auth());
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.subjects)).toBe(true);
    expect(res.body.subjects.length).toBeGreaterThan(0);
  });

  it('returns analytics for the authenticated user', async () => {
    const res = await request(app).get('/api/analytics/dashboard').set(auth());
    expect(res.status).toBe(200);
  });

  it('starts a practice session and returns questions', async () => {
    const res = await request(app)
      .post('/api/learning/session/start')
      .set(auth())
      .send({ subjectId: 'math', questionCount: 5, difficulty: 'medium' });
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.questions)).toBe(true);
    expect(res.body.questions.length).toBeGreaterThan(0);
  });

  it('caps oversized practice sessions to 50 questions', async () => {
    const res = await request(app)
      .post('/api/learning/session/start')
      .set(auth())
      .send({ config: { subjectId: 'math', questionCount: 100000, timed: false } });
    expect(res.status).toBe(200);
    expect(res.body.config.questionCount).toBe(50);
    expect(res.body.questions.length).toBeLessThanOrEqual(50);
  });

  it('rejects invalid practice session question counts', async () => {
    const res = await request(app)
      .post('/api/learning/session/start')
      .set(auth())
      .send({ config: { questionCount: -4, timed: false } });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_QUESTION_COUNT');
  });
});

describe('Learning Studio session and assessment validation', () => {
  const auth = () => ({ Authorization: `Bearer ${token}` });

  it('rejects fractional or string practice question counts', async () => {
    for (const questionCount of [2.5, '5']) {
      const res = await request(app).post('/api/learning/session/start').set(auth()).send({ config: { questionCount } });
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('INVALID_QUESTION_COUNT');
    }
  });

  it('rejects malformed excluded question IDs in practice sessions', async () => {
    const res = await request(app).post('/api/learning/session/start').set(auth())
      .send({ config: { questionCount: 5, excludeQuestionIds: ['q-1', 2] } });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_EXCLUDED_QUESTION_IDS');
  });

  it('rejects unsupported Olympiad contest tracks and invalid durations', async () => {
    const badTrack = await request(app).post('/api/learning/contest/start').set(auth())
      .send({ track: 'unknown', questionCount: 10, durationMinutes: 30 });
    expect(badTrack.status).toBe(400);
    expect(badTrack.body.code).toBe('INVALID_CONTEST_TRACK');

    const badDuration = await request(app).post('/api/learning/contest/start').set(auth())
      .send({ track: 'mixed', questionCount: 10, durationMinutes: 500 });
    expect(badDuration.status).toBe(400);
    expect(badDuration.body.code).toBe('INVALID_CONTEST_DURATION');
  });

  it('rejects malformed contest submission metadata', async () => {
    const res = await request(app).post('/api/learning/contest/submit').set(auth())
      .send({ contestId: 'not-a-contest', answers: [], timeSpentSeconds: '12' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_CONTEST_ANSWERS');
  });

  it('rejects malformed question-bank pagination instead of silently coercing it', async () => {
    const res = await request(app).get('/api/learning/questions?page=2abc&limit=20').set(auth());
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_QUESTION_PAGINATION');
  });

  it('rejects oversized question-bank search terms', async () => {
    const res = await request(app).get(`/api/learning/questions?search=${'x'.repeat(201)}`).set(auth());
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_QUESTION_SEARCH');
  });
});

describe('input validation', () => {
  const auth = () => ({ Authorization: `Bearer ${token}` });

  it('rejects an empty practice attempt instead of storing junk', async () => {
    const res = await request(app).post('/api/practice/submit-attempt').set(auth()).send({});
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_ATTEMPT');
    expect(res.body.error).toContain('questionId');
  });

  it('rejects a practice attempt missing isCorrect', async () => {
    const res = await request(app)
      .post('/api/practice/submit-attempt')
      .set(auth())
      .send({ questionId: 'q-1', subjectId: 'math' });
    expect(res.status).toBe(400);
    expect(res.body.error).toContain('isCorrect');
  });

  it('accepts a well-formed attempt', async () => {
    const res = await request(app)
      .post('/api/practice/submit-attempt')
      .set(auth())
      .send({ questionId: 'q-1', subjectId: 'math', isCorrect: true, selectedAnswer: 'A' });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('rejects non-finite or excessive solving time metadata', async () => {
    const res = await request(app)
      .post('/api/practice/submit-attempt')
      .set(auth())
      .send({ questionId: 'q-1', subjectId: 'math', isCorrect: true, selectedAnswer: 'A', solvingTimeSeconds: 999999 });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_ATTEMPT_METADATA');
  });

  it('rejects invalid hint counts', async () => {
    const res = await request(app)
      .post('/api/practice/submit-attempt')
      .set(auth())
      .send({ questionId: 'q-1', subjectId: 'math', isCorrect: true, selectedAnswer: 'A', hintsRevealedCount: -1 });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_ATTEMPT_METADATA');
  });

  it('returns JSON (not an HTML stack trace) for malformed JSON bodies', async () => {
    const res = await request(app)
      .post('/api/practice/submit-attempt')
      .set(auth())
      .set('Content-Type', 'application/json')
      .send('{bad json');

    expect(res.status).toBe(400);
    expect(res.headers['content-type']).toContain('application/json');
    expect(res.text).not.toContain('<html');
    expect(res.text).not.toContain('SyntaxError');
    expect(res.body.success).toBe(false);
  });
});


describe('analytics task input validation', () => {
  const auth = () => ({ Authorization: `Bearer ${token}` });

  it('rejects non-boolean mistake resolution values', async () => {
    const res = await request(app)
      .post('/api/analytics/mistakes/nonexistent/resolve')
      .set(auth())
      .send({ resolved: 'false' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_RESOLVED_STATUS');
  });

  it('rejects impossible calendar dates when scheduling mistake reviews', async () => {
    const res = await request(app)
      .post('/api/analytics/mistakes/nonexistent/schedule-task')
      .set(auth())
      .send({ scheduledDate: '2026-02-30' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_SCHEDULE_DATE');
  });

  it('rejects invalid 24-hour schedule times', async () => {
    const res = await request(app)
      .post('/api/analytics/mistakes/nonexistent/schedule-task')
      .set(auth())
      .send({ scheduledTime: '25:90' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_SCHEDULE_TIME');
  });
});


describe('planner mutation input validation', () => {
  const auth = () => ({ Authorization: `Bearer ${token}` });

  it('rejects impossible goal dates before persistence', async () => {
    const res = await request(app).post('/api/planner/goals').set(auth()).send({
      title: 'Study plan goal',
      startDate: '2026-02-30',
      deadline: '2027-01-01',
      subjects: ['math'],
    });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_GOAL');
  });

  it('rejects non-object goal payloads', async () => {
    const res = await request(app).post('/api/planner/goals').set(auth()).send(['not', 'a', 'goal']);
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_GOAL');
  });

  it('rejects invalid task dates and excessive durations', async () => {
    const res = await request(app).post('/api/planner/tasks').set(auth()).send({
      title: 'Review algebra',
      scheduledDate: '2026-02-30',
      estimatedDurationMinutes: 2000,
    });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_TASK');
  });

  it('rejects invalid task time ranges when rescheduling', async () => {
    const res = await request(app).post('/api/planner/tasks/nonexistent/reschedule').set(auth()).send({
      newDate: '2026-12-23',
      newStartTime: '18:30',
      newEndTime: '17:30',
    });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_TASK_SCHEDULE');
  });
});

describe('Creator Studio generation request validation', () => {
  const auth = () => ({ Authorization: `Bearer ${token}` });

  it('rejects a non-object generation payload before quota reservation', async () => {
    const res = await request(app)
      .post('/api/creator/generate')
      .set(auth())
      .send(['not', 'an', 'object']);
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_GENERATION_REQUEST');
  });

  it('rejects sourceIds when it is not an array', async () => {
    const res = await request(app)
      .post('/api/creator/generate')
      .set(auth())
      .send({ sourceIds: 'source-1' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_SOURCE_IDS');
  });

  it('rejects blank or non-string IDs in sourceIds', async () => {
    for (const sourceIds of [['source-1', '  '], ['source-1', 42]]) {
      const res = await request(app)
        .post('/api/creator/generate')
        .set(auth())
        .send({ sourceIds });
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('INVALID_SOURCE_IDS');
    }
  });

  it('rejects more than five source IDs', async () => {
    const res = await request(app)
      .post('/api/creator/generate')
      .set(auth())
      .send({ sourceIds: ['1', '2', '3', '4', '5', '6'] });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_SOURCE_IDS');
  });

  it('rejects ambiguous sourceId and sourceIds combinations', async () => {
    const res = await request(app)
      .post('/api/creator/generate')
      .set(auth())
      .send({ sourceId: 'source-1', sourceIds: ['source-2'] });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('AMBIGUOUS_SOURCE_IDS');
  });

  it('rejects non-string source text and non-object options', async () => {
    const badText = await request(app)
      .post('/api/creator/generate')
      .set(auth())
      .send({ sourceText: 123 });
    expect(badText.status).toBe(400);
    expect(badText.body.code).toBe('INVALID_SOURCE_TEXT');

    const badOptions = await request(app)
      .post('/api/creator/generate')
      .set(auth())
      .send({ options: ['invalid'] });
    expect(badOptions.status).toBe(400);
    expect(badOptions.body.code).toBe('INVALID_GENERATION_REQUEST');
  });
});

describe('Creator Studio generation source integrity', () => {
  const auth = () => ({ Authorization: `Bearer ${token}` });

  it('rejects duplicate selected source IDs before generation', async () => {
    const res = await request(app).post('/api/creator/generate').set(auth())
      .send({ sourceIds: ['source-a', ' source-a '] });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('DUPLICATE_SOURCE_IDS');
  });

  it('rejects mixing saved source IDs with inline source content', async () => {
    const res = await request(app).post('/api/creator/generate').set(auth())
      .send({ sourceId: 'source-a', sourceText: 'A separate text source.' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('AMBIGUOUS_SOURCE_CONTENT');
  });

  it('rejects unsupported resource types and difficulty values', async () => {
    const resourceType = await request(app).post('/api/creator/generate').set(auth())
      .send({ resourceType: 'video', sourceText: 'Source material.' });
    expect(resourceType.status).toBe(400);
    expect(resourceType.body.code).toBe('INVALID_RESOURCE_TYPE');

    const difficulty = await request(app).post('/api/creator/generate').set(auth())
      .send({ difficulty: 'impossible', sourceText: 'Source material.' });
    expect(difficulty.status).toBe(400);
    expect(difficulty.body.code).toBe('INVALID_DIFFICULTY');
  });

  it('does not silently generate from only the subset of selected sources that exist', async () => {
    const res = await request(app).post('/api/creator/generate').set(auth())
      .send({ sourceIds: ['missing-source-a', 'missing-source-b'] });
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('CREATOR_SOURCE_NOT_FOUND');
    expect(res.body.sourceIds).toEqual(['missing-source-a', 'missing-source-b']);
  });
});

describe('Creator Studio resource edit validation', () => {
  const auth = () => ({ Authorization: `Bearer ${token}` });

  it('rejects non-object and empty resource update payloads', async () => {
    const malformed = await request(app).put('/api/creator/resources/missing').set(auth()).send(['invalid']);
    expect(malformed.status).toBe(400);
    expect(malformed.body.code).toBe('INVALID_RESOURCE_UPDATE');

    const empty = await request(app).put('/api/creator/resources/missing').set(auth()).send({});
    expect(empty.status).toBe(400);
    expect(empty.body.code).toBe('EMPTY_RESOURCE_UPDATE');
  });

  it('rejects invalid content shapes and oversized resource content', async () => {
    const badShape = await request(app).put('/api/creator/resources/missing').set(auth()).send({ content: ['not', 'an', 'object'] });
    expect(badShape.status).toBe(400);
    expect(badShape.body.code).toBe('INVALID_RESOURCE_CONTENT');

    const tooLarge = await request(app).put('/api/creator/resources/missing').set(auth())
      .send({ content: { rawText: 'x'.repeat(1024 * 1024 + 1) } });
    expect(tooLarge.status).toBe(413);
    expect(tooLarge.body.code).toBe('RESOURCE_CONTENT_TOO_LARGE');
  });

  it('validates resource metadata and changelog before looking up the resource', async () => {
    const badDifficulty = await request(app).put('/api/creator/resources/missing').set(auth()).send({ difficulty: 'expert' });
    expect(badDifficulty.status).toBe(400);
    expect(badDifficulty.body.code).toBe('INVALID_RESOURCE_DIFFICULTY');

    const badTags = await request(app).put('/api/creator/resources/missing').set(auth()).send({ tags: [''] });
    expect(badTags.status).toBe(400);
    expect(badTags.body.code).toBe('INVALID_RESOURCE_TAGS');

    const badChangelog = await request(app).put('/api/creator/resources/missing').set(auth()).send({ changelog: 42 });
    expect(badChangelog.status).toBe(400);
    expect(badChangelog.body.code).toBe('INVALID_RESOURCE_CHANGELOG');
  });
});

describe('Creator Studio version history and recovery', () => {
  const auth = () => ({ Authorization: `Bearer ${token}` });

  it('rejects malformed version numbers and missing versions', async () => {
    const malformed = await request(app).post('/api/creator/resources/missing/versions/1.5/restore').set(auth()).send({});
    expect(malformed.status).toBe(400);
    expect(malformed.body.code).toBe('INVALID_RESOURCE_VERSION');

    const missing = await request(app).post('/api/creator/resources/missing/versions/1/restore').set(auth()).send({});
    expect(missing.status).toBe(404);
    expect(missing.body.code).toBe('RESOURCE_VERSION_NOT_FOUND');
  });

  it('restores historical content as a new version without rewriting history', async () => {
    const { Database } = await import('../server/db');
    const session = await request(app).get('/api/auth/me').set(auth());
    const userId = session.body.user.id;
    const created = Database.createResource(userId, {
      title: 'Version recovery test',
      resourceType: 'notes',
      content: { rawText: 'original content' },
    });

    const edit = await request(app).put(`/api/creator/resources/${created.id}`).set(auth())
      .send({ content: { rawText: 'edited content' }, changelog: 'Second version' });
    expect(edit.status).toBe(200);
    expect(edit.body.resource.version).toBe(2);

    const restore = await request(app).post(`/api/creator/resources/${created.id}/versions/1/restore`).set(auth()).send({});
    expect(restore.status).toBe(200);
    expect(restore.body.resource.content.rawText).toBe('original content');
    expect(restore.body.resource.version).toBe(3);
    expect(restore.body.restoredFromVersion).toBe(1);
    expect(restore.body.versions.map((item: any) => item.versionNumber)).toEqual([3, 2, 1]);

    const detail = await request(app).get(`/api/creator/resources/${created.id}`).set(auth());
    expect(detail.status).toBe(200);
    expect(detail.body.versions).toHaveLength(3);
    expect(detail.body.versions.find((item: any) => item.versionNumber === 2).content.rawText).toBe('edited content');
  });
});

describe('cookie-backed end-to-end learner workflow', () => {
  it('keeps signup, onboarding, planner data and sign-out in one authenticated session', async () => {
    const agent = request.agent(app);
    const email = `journey_${Date.now()}@learn.co`;

    const signup = await agent.post('/api/auth/signup').send({
      email,
      password: PASSWORD,
      fullName: 'Journey Learner',
    });
    expect(signup.status).toBe(201);
    expect(signup.headers['set-cookie']).toBeTruthy();
    expect(signup.body.token).toBeTruthy();

    // The browser session is carried by the HttpOnly cookie, not a manually
    // copied bearer token, across the following module boundaries.
    const session = await agent.get('/api/auth/me');
    expect(session.status).toBe(200);
    expect(session.body.user.email).toBe(email);

    // Browser mutations must send the double-submit token paired with the
    // CSRF cookie established by signup/session bootstrap.
    const csrfBootstrap = await agent.get('/api/auth/csrf');
    expect(csrfBootstrap.status).toBe(200);
    const csrfHeaders = { 'x-csrf-token': csrfBootstrap.body.csrfToken };

    const onboarding = await agent.post('/api/auth/onboarding').set(csrfHeaders).send({
      displayName: 'Journey Learner',
      educationLevel: 'secondary',
      subjects: ['math', 'physics'],
      learningGoals: ['Build a consistent study routine'],
      preferredStudyTimeMinutes: 60,
    });
    expect(onboarding.status).toBe(200);
    expect(onboarding.body.profile.onboardingStatus).toBe('COMPLETED');

    const goal = await agent.post('/api/planner/goals').set(csrfHeaders).send({
      title: 'Complete mechanics revision',
      startDate: '2026-12-22',
      deadline: '2027-01-05',
      subjects: ['physics'],
      topics: ['kinematics', 'laws of motion'],
    });
    expect(goal.status).toBe(201);
    expect(goal.body.goal.id).toBeTruthy();

    const task = await agent.post('/api/planner/tasks').set(csrfHeaders).send({
      title: 'Revise kinematics',
      scheduledDate: '2026-12-23',
      estimatedDurationMinutes: 45,
      goalId: goal.body.goal.id,
      subjectId: 'physics',
    });
    expect(task.status).toBe(201);
    expect(task.body.task.id).toBeTruthy();

    const overview = await agent.get('/api/planner/overview');
    expect(overview.status).toBe(200);
    expect(overview.body.goals.some((item: any) => item.id === goal.body.goal.id)).toBe(true);
    expect(overview.body.tasks.some((item: any) => item.id === task.body.task.id)).toBe(true);

    const signout = await agent.post('/api/auth/signout').set(csrfHeaders);
    expect(signout.status).toBe(200);
    expect(signout.body.success).toBe(true);

    expect((await agent.get('/api/auth/me')).status).toBe(401);
    expect((await agent.get('/api/planner/overview')).status).toBe(401);
  }, 30_000);
});

describe('Learning question-bank import quality', () => {
  const auth = () => ({ Authorization: `Bearer ${token}` });

  it('rejects duplicate prompts in one Creator Studio quiz before importing', async () => {
    const { Database } = await import('../server/db');
    const session = await request(app).get('/api/auth/me').set(auth());
    const resource = Database.createResource(session.body.user.id, {
      title: 'Duplicate quiz import test',
      resourceType: 'quiz',
      content: { quiz: [
        { question: 'What is energy?', options: ['Ability to do work', 'Speed'], correctIndex: 0 },
        { question: '  WHAT is energy?! ', options: ['Ability to do work', 'Speed'], correctIndex: 0 },
      ] },
    });
    const imported = await request(app).post('/api/learning/import-creator-quiz')
      .set(auth()).send({ resourceId: resource.id });
    expect(imported.status).toBe(422);
    expect(imported.body.error).toMatch(/duplicates an earlier question/i);
  });

  it('keeps distinct imported prompts distinct after normalization', async () => {
    const { Database } = await import('../server/db');
    const session = await request(app).get('/api/auth/me').set(auth());
    const resource = Database.createResource(session.body.user.id, {
      title: 'Distinct quiz import test',
      resourceType: 'quiz',
      content: { quiz: [
        { question: 'What is energy?', options: ['Ability to do work', 'Speed'], correctIndex: 0 },
        { question: 'What is force?', options: ['A push or pull', 'Energy'], correctIndex: 0 },
      ] },
    });
    const imported = await request(app).post('/api/learning/import-creator-quiz')
      .set(auth()).send({ resourceId: resource.id });
    expect(imported.status).toBe(200);
    expect(imported.body.importedCount).toBe(2);
  });

  it('rejects repeated answer choices in imported quiz items', async () => {
    const { Database } = await import('../server/db');
    const session = await request(app).get('/api/auth/me').set(auth());
    const resource = Database.createResource(session.body.user.id, {
      title: 'Duplicate options import test',
      resourceType: 'quiz',
      content: { quiz: [
        { question: 'Which is a prime number?', options: ['7', ' 7 '], correctIndex: 0 },
      ] },
    });
    const imported = await request(app).post('/api/learning/import-creator-quiz')
      .set(auth()).send({ resourceId: resource.id });
    expect(imported.status).toBe(422);
    expect(imported.body.error).toMatch(/distinct valid choices/i);
  });
});

describe('Learning question-bank filter validation', () => {
  it('rejects unsupported and repeated filter parameters', async () => {
    const unsupported = await request(app).get('/api/learning/questions?difficulty=impossible');
    expect(unsupported.status).toBe(400);
    expect(unsupported.body.code).toBe('INVALID_QUESTION_FILTER');

    const repeated = await request(app).get('/api/learning/questions?subjectId=math&subjectId=physics');
    expect(repeated.status).toBe(400);
    expect(repeated.body.code).toBe('INVALID_QUESTION_FILTER');

    const invalidSearch = await request(app).get('/api/learning/questions?search=a&search=b');
    expect(invalidSearch.status).toBe(400);
    expect(invalidSearch.body.code).toBe('INVALID_QUESTION_SEARCH');
  });
});

describe('Olympiad contest timing and submission integrity', () => {
  const auth = () => ({ Authorization: `Bearer ${token}` });

  it('rejects submissions after the server-enforced contest duration', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-22T10:00:00.000Z'));
    try {
      const start = await request(app).post('/api/learning/contest/start').set(auth())
        .send({ track: 'mixed', questionCount: 5, durationMinutes: 10 });
      expect(start.status).toBe(200);

      vi.setSystemTime(new Date('2026-12-22T10:10:01.000Z'));
      const submit = await request(app).post('/api/learning/contest/submit').set(auth())
        .send({ contestId: start.body.contestId, answers: {}, timeSpentSeconds: 1 });
      expect(submit.status).toBe(410);
      expect(submit.body.code).toBe('CONTEST_EXPIRED');
    } finally {
      vi.useRealTimers();
    }
  });

  it('rejects answers for questions that were not issued in the contest', async () => {
    const start = await request(app).post('/api/learning/contest/start').set(auth())
      .send({ track: 'mixed', questionCount: 5, durationMinutes: 30 });
    expect(start.status).toBe(200);

    const submit = await request(app).post('/api/learning/contest/submit').set(auth())
      .send({
        contestId: start.body.contestId,
        answers: { 'not-issued-question-id': 'A' },
        timeSpentSeconds: 1,
      });
    expect(submit.status).toBe(400);
    expect(submit.body.code).toBe('INVALID_CONTEST_ANSWERS');
  });

  it('returns a review for every issued contest question when unanswered', async () => {
    const start = await request(app).post('/api/learning/contest/start').set(auth())
      .send({ track: 'mixed', questionCount: 5, durationMinutes: 30 });
    expect(start.status).toBe(200);

    const submit = await request(app).post('/api/learning/contest/submit').set(auth())
      .send({ contestId: start.body.contestId, answers: {}, timeSpentSeconds: 1 });
    expect(submit.status).toBe(200);
    expect(submit.body.totalQuestions).toBe(5);
    expect(submit.body.reviews).toHaveLength(5);
    expect(submit.body.correctCount).toBe(0);
  });

  it('requires a bounded contest identifier before lookup', async () => {
    const submit = await request(app).post('/api/learning/contest/submit').set(auth())
      .send({ contestId: 'x'.repeat(129), answers: {}, timeSpentSeconds: 0 });
    expect(submit.status).toBe(400);
    expect(submit.body.code).toBe('INVALID_CONTEST_ID');
  });
});

describe('unknown API routes', () => {
  it('returns a JSON 404 rather than the SPA shell', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toContain('application/json');
    expect(res.body.success).toBe(false);
  });
});


describe('exam readiness calibration', () => {
  it('does not invent an accuracy baseline or pacing estimate for a new learner', async () => {
    const signup = await request(app).post('/api/auth/signup').send({
      email: `coldstart_${Date.now()}@learn.co`,
      password: PASSWORD,
      fullName: 'Cold Start Learner',
    });
    expect(signup.status).toBe(201);

    const res = await request(app)
      .get('/api/analytics/exam-readiness')
      .set('Authorization', `Bearer ${signup.body.token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.accuracyScore).toBeNull();
    expect(res.body.data.estimatedReadinessScore).toBe(0);
    expect(res.body.data.projectedPacingDaysRemaining).toBeNull();
  });
});
