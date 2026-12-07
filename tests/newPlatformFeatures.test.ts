import { beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { gradeQuestionAnswer } from '../src/utils/gradeAnswer';
import { CURRICULUM_DATA } from '../src/data/curriculumData';

let app: Express;
let db: typeof import('../server/db').Database;
let AdaptiveAnalyticsEngine: typeof import('../server/services/adaptiveAnalyticsEngine').AdaptiveAnalyticsEngine;

async function signupUser(prefix: string) {
  const email = `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@test.co`;
  const res = await request(app).post('/api/auth/signup').send({
    email,
    password: 'Password!23',
    fullName: `${prefix} Scholar`,
  });
  expect(res.status).toBe(201);
  return {
    token: res.body.token as string,
    userId: res.body.user.id as string,
    email,
  };
}

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

beforeAll(async () => {
  vi.stubEnv('GEMINI_API_KEY', '');
  vi.stubEnv('FIREBASE_ADMIN_DISABLED', 'true');
  process.env.NODE_ENV = 'test';
  process.env.LEARNCO_DB_FILE = `/tmp/learnco-new-features-${process.pid}.json`;
  const mod = await import('../server.js');
  app = await mod.createApp();
  db = (await import('../server/db')).Database;
  AdaptiveAnalyticsEngine = (await import('../server/services/adaptiveAnalyticsEngine')).AdaptiveAnalyticsEngine;
}, 60_000);

describe('Interactive Question Grading (fill_in_blank, match_following, drag_drop)', () => {
  it('grades single and multi-blank fill_in_blank answers with normalization and synonyms', () => {
    const singleBlank = {
      questionType: 'fill_in_blank' as const,
      correctAnswer: 'chain rule / differentiation chain rule',
    };
    expect(gradeQuestionAnswer(singleBlank, '  Chain   Rule ')).toBe(true);
    expect(gradeQuestionAnswer(singleBlank, 'product rule')).toBe(false);

    const multiBlank = {
      questionType: 'fill_in_blank' as const,
      correctAnswer: ['mitochondria', 'atp'],
    };
    expect(gradeQuestionAnswer(multiBlank, ['Mitochondria', ' ATP '])).toBe(true);
    expect(gradeQuestionAnswer(multiBlank, ['nucleus', 'atp'])).toBe(false);
    expect(gradeQuestionAnswer(multiBlank, ['mitochondria'])).toBe(false);
  });

  it('grades match_following pairs from array or JSON map identically', () => {
    const matchQ = {
      questionType: 'match_following' as const,
      correctAnswer: ['Derivative=>Slope', 'Integral=>Area', 'Limit=>Behavior'],
    };
    expect(
      gradeQuestionAnswer(
        matchQ,
        JSON.stringify({ Integral: 'Area', Limit: 'Behavior', Derivative: 'Slope' })
      )
    ).toBe(true);
    expect(
      gradeQuestionAnswer(matchQ, ['Limit=>Behavior', 'Derivative=>Slope', 'Integral=>Area'])
    ).toBe(true);
    expect(
      gradeQuestionAnswer(
        matchQ,
        JSON.stringify({ Derivative: 'Area', Integral: 'Slope', Limit: 'Behavior' })
      )
    ).toBe(false);
  });

  it('grades drag_drop sequences strictly by order', () => {
    const dragQ = {
      questionType: 'drag_drop' as const,
      correctAnswer: ['Prophase', 'Metaphase', 'Anaphase', 'Telophase'],
    };
    expect(
      gradeQuestionAnswer(dragQ, ['prophase', 'Metaphase', 'Anaphase', 'Telophase'])
    ).toBe(true);
    expect(
      gradeQuestionAnswer(dragQ, ['Metaphase', 'Prophase', 'Anaphase', 'Telophase'])
    ).toBe(false);
  });
});

describe('Gamification Studio Routes (/api/gamification)', () => {
  it('rejects unauthenticated access across gamification endpoints', async () => {
    const endpoints = [
      { method: 'get' as const, url: '/api/gamification/summary' },
      { method: 'post' as const, url: '/api/gamification/claim-mission' },
      { method: 'post' as const, url: '/api/gamification/mystery-challenge/start' },
      { method: 'post' as const, url: '/api/gamification/survival/start' },
      { method: 'post' as const, url: '/api/gamification/boss/complete' },
    ];
    for (const ep of endpoints) {
      const res = await request(app)[ep.method](ep.url).send({});
      expect(res.status, ep.url).toBe(401);
    }
  });

  it('returns 10 badges, missions, unlockables, and prevents duplicate mission claims', async () => {
    const { token, userId } = await signupUser('gam-mission');

    // Before completing mission, claiming daily-solve-3 must be rejected with 400
    const premature = await request(app)
      .post('/api/gamification/claim-mission')
      .set(auth(token))
      .send({ missionId: 'daily-solve-3' });
    expect(premature.status).toBe(400);

    // Submit 3 valid server attempts today via /api/practice/submit-attempt
    const bankModule = await import('../server/data/questionBankData');
    const sampleBankQs = bankModule.MASTER_QUESTION_BANK.slice(0, 3);
    for (let i = 0; i < sampleBankQs.length; i++) {
      const q = sampleBankQs[i];
      const subRes = await request(app)
        .post('/api/practice/submit-attempt')
        .set(auth(token))
        .send({
          attemptId: `att-mission-${userId}-${i}`,
          questionId: q.id,
          subjectId: q.subjectId,
          topicId: q.topicId,
          conceptId: q.conceptId,
          difficulty: q.difficulty,
          questionText: q.questionText,
          selectedAnswer: q.correctAnswer,
          isCorrect: true,
          solvingTimeSeconds: 12,
          hintsRevealedCount: 0,
        });
      expect(subRes.status).toBe(200);
    }

    const summary = await request(app).get('/api/gamification/summary').set(auth(token));
    expect(summary.status).toBe(200);
    expect(summary.body.badges).toHaveLength(10);
    expect(summary.body.missions.length).toBeGreaterThanOrEqual(4);

    // Claim daily-solve-3 once -> 200
    const firstClaim = await request(app)
      .post('/api/gamification/claim-mission')
      .set(auth(token))
      .send({ missionId: 'daily-solve-3' });
    expect(firstClaim.status).toBe(200);
    expect(firstClaim.body.awarded).toBe(20);
    const xpAfterFirst = firstClaim.body.xp;

    // Duplicate claim -> 409 and XP unchanged
    const secondClaim = await request(app)
      .post('/api/gamification/claim-mission')
      .set(auth(token))
      .send({ missionId: 'daily-solve-3' });
    expect(secondClaim.status).toBe(409);

    const summaryAfter = await request(app).get('/api/gamification/summary').set(auth(token));
    expect(summaryAfter.body.gamification.xp).toBe(xpAfterFirst);
  });

  it('starts and submits Daily Mystery Challenge cleanly and blocks replay same day', async () => {
    const { token } = await signupUser('mystery');
    const startRes = await request(app)
      .post('/api/gamification/mystery-challenge/start')
      .set(auth(token))
      .send({});
    expect(startRes.status).toBe(200);
    expect(startRes.body.questions.length).toBeGreaterThan(0);
    expect(startRes.body.questions[0].correctAnswer).toBeUndefined();

    const { challengeId } = startRes.body;
    const bankModule = await import('../server/data/questionBankData');
    const answers: Record<string, any> = {};
    for (const q of startRes.body.questions) {
      const fullQ = bankModule.MASTER_QUESTION_BANK.find((b) => b.id === q.id);
      if (fullQ) answers[q.id] = fullQ.correctAnswer;
    }

    const submitRes = await request(app)
      .post('/api/gamification/mystery-challenge/submit')
      .set(auth(token))
      .send({ challengeId, answers });
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.passed).toBe(true);
    expect(submitRes.body.xpAwarded).toBe(40);

    // Second start same day should return 409
    const replayRes = await request(app)
      .post('/api/gamification/mystery-challenge/start')
      .set(auth(token))
      .send({});
    expect(replayRes.status).toBe(409);
  });

  it('verifies Survival Mode streak server-side and rejects bogus answers', async () => {
    const { token } = await signupUser('survival');
    const startRes = await request(app)
      .post('/api/gamification/survival/start')
      .set(auth(token))
      .send({ subjectId: 'math' });
    expect(startRes.status).toBe(200);
    expect(startRes.body.questions.length).toBeGreaterThanOrEqual(4);

    const { runId, questions } = startRes.body;
    const bankModule = await import('../server/data/questionBankData');

    // Submit 3 correct answers, then 1 wrong answer
    const submissions = questions.slice(0, 4).map((q: any, idx: number) => {
      const realQ = bankModule.MASTER_QUESTION_BANK.find((b) => b.id === q.id);
      return {
        questionId: q.id,
        selectedAnswer: idx < 3 && realQ ? realQ.correctAnswer : 'DEFINITELY_WRONG_ANSWER',
      };
    });

    const completeRes = await request(app)
      .post('/api/gamification/survival/complete')
      .set(auth(token))
      .send({ runId, submissions });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.verifiedStreak).toBe(3);
    expect(completeRes.body.xpAwarded).toBe(15);

    // Repeating the exact same runId must not award duplicate bonus XP
    const replayComplete = await request(app)
      .post('/api/gamification/survival/complete')
      .set(auth(token))
      .send({ runId, submissions });
    expect(replayComplete.status).toBe(200);
    expect(replayComplete.body.xpAwarded).toBe(0);
  });

  it('enforces >=70% accuracy threshold on Chapter Boss Battle completion', async () => {
    const { token } = await signupUser('boss');
    const chapterId = CURRICULUM_DATA[0].chapters[0].id;
    const bankModule = await import('../server/data/questionBankData');
    const sampleQs = bankModule.MASTER_QUESTION_BANK.slice(0, 4);

    // 1 of 4 correct -> 25% -> not defeated
    const failRes = await request(app)
      .post('/api/gamification/boss/complete')
      .set(auth(token))
      .send({
        chapterId,
        submissions: sampleQs.map((q, idx) => ({
          questionId: q.id,
          selectedAnswer: idx === 0 ? q.correctAnswer : 'WRONG',
        })),
      });
    expect(failRes.status).toBe(200);
    expect(failRes.body.defeated).toBe(false);
    expect(failRes.body.xpAwarded).toBe(0);

    // 4 of 4 correct -> 100% -> defeated + 50 XP
    const winRes = await request(app)
      .post('/api/gamification/boss/complete')
      .set(auth(token))
      .send({
        chapterId,
        submissions: sampleQs.map((q) => ({
          questionId: q.id,
          selectedAnswer: q.correctAnswer,
        })),
      });
    expect(winRes.status).toBe(200);
    expect(winRes.body.defeated).toBe(true);
    expect(winRes.body.xpAwarded).toBe(50);
  });
});

describe('Honest Analytics & Cold-Start Trends', () => {
  it('returns null accuracy and zero solved trend points for a new user with zero attempts', async () => {
    const { userId } = await signupUser('coldstart');
    const dashboard = AdaptiveAnalyticsEngine.getDashboard(userId);
    expect(dashboard.isColdStart).toBe(true);
    expect(dashboard.overallAccuracy).toBeNull();
    expect(dashboard.totalAttemptsCount).toBe(0);
    for (const pt of dashboard.progressTrends.weekly) {
      expect(pt.questionsSolved).toBe(0);
      expect(pt.accuracy).toBeNull();
    }
    const diag = await AdaptiveAnalyticsEngine.generateAiDiagnosticSummary(userId);
    expect(diag.headline).toContain('Baseline Ready');
    expect(diag.cognitiveProfile).toContain('Accuracy: N/A');
    expect(diag.cognitiveProfile).toContain('offline');
  });
});

describe('Personal Library CRUD, SM-2 Flashcards & Cross-User Isolation', () => {
  it('creates, reviews (SM-2), deletes notes & flashcards with strict cross-user 404 isolation', async () => {
    const userA = await signupUser('libA');
    const userB = await signupUser('libB');

    // User A creates a note
    const noteRes = await request(app)
      .post('/api/user/notes')
      .set(auth(userA.token))
      .send({
        title: 'Eigenvalue Notes',
        subjectId: 'math',
        difficulty: 'intermediate',
        summary: 'Characteristic polynomial det(A - lambda I) = 0',
        markdownNotes: '### Eigenvalues\nSolve det(A - lambda I) = 0.',
        keyTerms: ['eigenvalue', 'eigenvector'],
      });
    expect(noteRes.status).toBe(201);
    const noteId = noteRes.body.note.id;

    // User B cannot see or delete User A's note
    const listB = await request(app).get('/api/user/notes').set(auth(userB.token));
    expect(listB.status).toBe(200);
    expect(listB.body.notes).toHaveLength(0);

    const deleteByB = await request(app)
      .delete(`/api/user/notes/${noteId}`)
      .set(auth(userB.token));
    expect(deleteByB.status).toBe(404);

    // User A creates a flashcard and reviews it via SM-2
    const cardRes = await request(app)
      .post('/api/user/flashcards')
      .set(auth(userA.token))
      .send({
        front: 'Derivative of sin(x)',
        back: 'cos(x)',
        subjectId: 'math',
        difficulty: 'beginner',
      });
    expect(cardRes.status).toBe(201);
    const cardId = cardRes.body.flashcard.id;
    expect(cardRes.body.flashcard.repetitions).toBe(0);

    const rev1 = await request(app)
      .post(`/api/user/flashcards/${cardId}/review`)
      .set(auth(userA.token))
      .send({ quality: 5 });
    expect(rev1.status).toBe(200);
    expect(rev1.body.flashcard.repetitions).toBe(1);
    expect(rev1.body.flashcard.intervalDays).toBe(1);

    const rev2 = await request(app)
      .post(`/api/user/flashcards/${cardId}/review`)
      .set(auth(userA.token))
      .send({ quality: 5 });
    expect(rev2.status).toBe(200);
    expect(rev2.body.flashcard.repetitions).toBe(2);
    expect(rev2.body.flashcard.intervalDays).toBe(6);

    // Cross-user SM-2 review is rejected with 404
    const revByB = await request(app)
      .post(`/api/user/flashcards/${cardId}/review`)
      .set(auth(userB.token))
      .send({ quality: 5 });
    expect(revByB.status).toBe(404);

    // Clean up User A's note & card
    expect((await request(app).delete(`/api/user/notes/${noteId}`).set(auth(userA.token))).status).toBe(200);
    expect((await request(app).delete(`/api/user/flashcards/${cardId}`).set(auth(userA.token))).status).toBe(200);
  });
});

describe('AI Tools Endpoints Validation & Honest 503 Unavailable', () => {
  it('requires authentication and returns 400 on missing inputs or 503 AI_UNAVAILABLE without Gemini key', async () => {
    const unauth = await request(app).post('/api/ai/teacher').send({ topic: 'Calculus' });
    expect(unauth.status).toBe(401);

    const { token } = await signupUser('aitools');

    const badTeacher = await request(app).post('/api/ai/teacher').set(auth(token)).send({ topic: '' });
    expect(badTeacher.status).toBe(400);

    const offlineTeacher = await request(app)
      .post('/api/ai/teacher')
      .set(auth(token))
      .send({ topic: 'Chain Rule', subject: 'math', difficulty: 'beginner' });
    expect(offlineTeacher.status).toBe(503);
    expect(['AI_UNAVAILABLE', 'API_KEY_MISSING']).toContain(offlineTeacher.body.code);

    const offlineNotes = await request(app)
      .post('/api/ai/notes-maker')
      .set(auth(token))
      .send({ subject: 'physics', material: 'Newton second law F = ma', difficulty: 'intermediate' });
    expect(offlineNotes.status).toBe(503);
    expect(['AI_UNAVAILABLE', 'API_KEY_MISSING']).toContain(offlineNotes.body.code);

    const offlineRevision = await request(app)
      .post('/api/ai/revision-assistant')
      .set(auth(token))
      .send({ focusSubject: 'cs', daysAvailable: 5, difficulty: 'advanced', weakTopics: ['Graphs'] });
    expect(offlineRevision.status).toBe(503);
    expect(['AI_UNAVAILABLE', 'API_KEY_MISSING']).toContain(offlineRevision.body.code);

    const badEval = await request(app)
      .post('/api/ai/evaluate-test')
      .set(auth(token))
      .send({ questionPrompt: '', studentAnswer: '' });
    expect(badEval.status).toBe(400);

    const offlineEval = await request(app)
      .post('/api/ai/evaluate-test')
      .set(auth(token))
      .send({
        subject: 'math',
        questionPrompt: 'Integrate 2x dx',
        studentAnswer: 'x^2 + C',
        difficulty: 'intermediate',
      });
    expect(offlineEval.status).toBe(503);
    expect(['AI_UNAVAILABLE', 'API_KEY_MISSING']).toContain(offlineEval.body.code);
  });
});
