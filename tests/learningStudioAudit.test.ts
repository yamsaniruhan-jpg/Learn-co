import { beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { MASTER_QUESTION_BANK, findMasterQuestionById } from '../server/data/questionBankData';
import { CURRICULUM_DATA } from '../src/data/curriculumData';
import { gradeQuestionAnswer, isValidSubmittedAnswer } from '../src/utils/gradeAnswer';
import {
  generateFreshParameterizedQuestions,
  resolveParameterizedQuestionById,
} from '../server/services/parameterizedQuestionGenerator';
import { QuestionSelectionEngine } from '../server/services/questionSelectionEngine';
import { AdaptiveAnalyticsEngine } from '../server/services/adaptiveAnalyticsEngine';
import { Database } from '../server/db';

let app: Express;

beforeAll(async () => {
  vi.stubEnv('FIREBASE_ADMIN_DISABLED', 'true');
  vi.stubEnv('GEMINI_API_KEY', '');
  app = await (await import('../server')).createApp();
}, 60_000);

async function createTestUser(prefix: string): Promise<{ token: string; userId: string }> {
  const res = await request(app)
    .post('/api/auth/signup')
    .send({
      email: `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.test`,
      password: 'Password123',
      fullName: `Scholar ${prefix}`,
    });
  expect(res.status).toBe(201);
  return { token: res.body.token, userId: res.body.user.id };
}

describe('Learning Studio Comprehensive Audit', () => {
  it('guarantees 100% self-grading & valid answer keys across MASTER_QUESTION_BANK and zero intra-topic duplicate stems', () => {
    expect(MASTER_QUESTION_BANK.length).toBeGreaterThan(8000);

    const seenTopicStems = new Set<string>();
    let duplicateTopicStems = 0;

    for (const q of MASTER_QUESTION_BANK) {
      expect(
        isValidSubmittedAnswer(q.correctAnswer),
        `Invalid correctAnswer on ${q.id}: ${JSON.stringify(q.correctAnswer)}`
      ).toBe(true);
      expect(
        gradeQuestionAnswer(q, q.correctAnswer),
        `Self-grading failed on ${q.id} (${q.questionType}): ${JSON.stringify(q.correctAnswer)}`
      ).toBe(true);

      // Worked-example numerical items must only carry clean finite numbers
      if (q.id.startsWith('q-concept-') && q.id.includes('-we-') && q.questionType === 'numerical') {
        expect(typeof q.correctAnswer === 'number' || /^[+-]?\d+(\.\d+)?$/.test(String(q.correctAnswer))).toBe(true);
      }

      const stripped = q.questionText
        .replace(/^\[[^\]]+\]\s*/, '')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();
      const topicStemKey = `${q.topicId}::${stripped}`;
      if (seenTopicStems.has(topicStemKey)) {
        duplicateTopicStems++;
      } else {
        seenTopicStems.add(topicStemKey);
      }
    }

    expect(duplicateTopicStems).toBe(0);

    // Specifically verify fill_in_blank synonym items grade both individual synonyms and full strings
    const mathFill = findMasterQuestionById('q-math-fill-01')!;
    expect(gradeQuestionAnswer(mathFill, '0')).toBe(true);
    expect(gradeQuestionAnswer(mathFill, 'zero')).toBe(true);
    expect(gradeQuestionAnswer(mathFill, '1')).toBe(false);

    const physFill = findMasterQuestionById('q-phys-fill-01')!;
    expect(gradeQuestionAnswer(physFill, 'Lenz')).toBe(true);
    expect(gradeQuestionAnswer(physFill, "Lenz's")).toBe(true);

    const csFill = findMasterQuestionById('q-cs-fill-01')!;
    expect(gradeQuestionAnswer(csFill, 'log n')).toBe(true);
    expect(gradeQuestionAnswer(csFill, 'log2(n)')).toBe(true);
  });

  it('adapts difficulty distribution based on learner accuracy in difficultyMode: adaptive', async () => {
    const lowUser = await createTestUser('adapt-low');
    const highUser = await createTestUser('adapt-high');

    const mathBank = MASTER_QUESTION_BANK.filter(
      (q) => q.subjectId === 'math' && q.topicId === 'math-topic-monotonicity'
    );

    // Seed 5 wrong attempts for lowUser
    for (let i = 0; i < 5; i++) {
      const q = mathBank[i];
      const r = await request(app)
        .post('/api/practice/submit-attempt')
        .set('Authorization', `Bearer ${lowUser.token}`)
        .send({
          attemptId: `low-att-${i}-${Date.now()}`,
          questionId: q.id,
          subjectId: q.subjectId,
          topicId: q.topicId,
          conceptId: q.conceptId,
          difficulty: q.difficulty,
          questionText: q.questionText,
          selectedAnswer: '__DEFINITELY_WRONG_ANSWER__',
          correctAnswer: Array.isArray(q.correctAnswer) ? q.correctAnswer.join(', ') : q.correctAnswer,
          isCorrect: false,
          explanation: q.explanation,
          solvingTimeSeconds: 20,
          hintsRevealedCount: 0,
        });
      expect(r.status).toBe(200);
    }

    // Seed 5 correct attempts for highUser
    for (let i = 0; i < 5; i++) {
      const q = mathBank[i];
      const r = await request(app)
        .post('/api/practice/submit-attempt')
        .set('Authorization', `Bearer ${highUser.token}`)
        .send({
          attemptId: `high-att-${i}-${Date.now()}`,
          questionId: q.id,
          subjectId: q.subjectId,
          topicId: q.topicId,
          conceptId: q.conceptId,
          difficulty: q.difficulty,
          questionText: q.questionText,
          selectedAnswer: q.correctAnswer,
          correctAnswer: Array.isArray(q.correctAnswer) ? q.correctAnswer.join(', ') : q.correctAnswer,
          isCorrect: true,
          explanation: q.explanation,
          solvingTimeSeconds: 15,
          hintsRevealedCount: 0,
        });
      expect(r.status).toBe(200);
    }

    const lowSession = QuestionSelectionEngine.selectPracticeSession(lowUser.userId, {
      subjectId: 'math',
      questionCount: 5,
      difficultyMode: 'adaptive',
      timed: false,
    });
    const highSession = QuestionSelectionEngine.selectPracticeSession(highUser.userId, {
      subjectId: 'math',
      questionCount: 5,
      difficultyMode: 'adaptive',
      timed: false,
    });

    expect(lowSession).toHaveLength(5);
    expect(highSession).toHaveLength(5);

    const rank = { easy: 1, easy_medium: 2, medium: 3, medium_hard: 4, hard: 5 };
    const avgLow = lowSession.reduce((s, q) => s + rank[q.difficulty], 0) / lowSession.length;
    const avgHigh = highSession.reduce((s, q) => s + rank[q.difficulty], 0) / highSession.length;
    expect(avgHigh).toBeGreaterThan(avgLow);
  });

  it('auto-resolves MistakeRecords when answered correctly, deduplicates repeat mistakes, and backfills mistake_remediation sessions', async () => {
    const { token, userId } = await createTestUser('mistake-flow');
    const targetQ = findMasterQuestionById('q-math-deriv-01')!;

    // 1. Answer wrong twice -> single MistakeRecord with mistakeCount = 2
    for (let k = 0; k < 2; k++) {
      const wrongRes = await request(app)
        .post('/api/practice/submit-attempt')
        .set('Authorization', `Bearer ${token}`)
        .send({
          attemptId: `m-wrong-${k}-${Date.now()}`,
          questionId: targetQ.id,
          subjectId: targetQ.subjectId,
          topicId: targetQ.topicId,
          conceptId: targetQ.conceptId,
          difficulty: targetQ.difficulty,
          questionText: targetQ.questionText,
          selectedAnswer: '$x = 3$ only',
          correctAnswer: targetQ.correctAnswer,
          isCorrect: false,
          explanation: targetQ.explanation,
          solvingTimeSeconds: 18,
          hintsRevealedCount: 0,
        });
      expect(wrongRes.status).toBe(200);
      expect(wrongRes.body.isCorrect).toBe(false);
    }

    const openMistakes = Database.getMistakes(userId).filter((m) => !m.resolved);
    expect(openMistakes).toHaveLength(1);
    expect(openMistakes[0].questionId).toBe(targetQ.id);
    expect(openMistakes[0].mistakeCount).toBe(2);

    // 2. Request 5-question mistake_remediation session -> includes the 1 unresolved mistake + 4 related backfill questions
    const remSession = QuestionSelectionEngine.selectPracticeSession(userId, {
      subjectId: 'math',
      mode: 'mistake_remediation',
      questionCount: 5,
      timed: false,
    });
    expect(remSession).toHaveLength(5);
    expect(remSession.some((q) => q.id === targetQ.id)).toBe(true);

    // 3. Verify getWeakTopics resolves human-readable topicTitle without double-counting attempts
    const weakTopics = QuestionSelectionEngine.getWeakTopics(userId);
    expect(weakTopics.length).toBeGreaterThan(0);
    const monoSignal = weakTopics.find((w) => w.topicId === targetQ.topicId)!;
    expect(monoSignal.topicTitle).not.toBe(targetQ.topicId);
    expect(monoSignal.totalAttempts).toBe(2);

    // 4. Answer targetQ correctly -> MistakeRecord automatically resolves!
    const fixRes = await request(app)
      .post('/api/practice/submit-attempt')
      .set('Authorization', `Bearer ${token}`)
      .send({
        attemptId: `m-fix-${Date.now()}`,
        questionId: targetQ.id,
        subjectId: targetQ.subjectId,
        topicId: targetQ.topicId,
        conceptId: targetQ.conceptId,
        difficulty: targetQ.difficulty,
        questionText: targetQ.questionText,
        selectedAnswer: targetQ.correctAnswer,
        correctAnswer: targetQ.correctAnswer,
        isCorrect: true,
        explanation: targetQ.explanation,
        solvingTimeSeconds: 12,
        hintsRevealedCount: 0,
      });
    expect(fixRes.status).toBe(200);
    expect(fixRes.body.isCorrect).toBe(true);
    expect(fixRes.body.xpEarned).toBe(5);

    const afterMistakes = Database.getMistakes(userId);
    expect(afterMistakes).toHaveLength(1);
    expect(afterMistakes[0].resolved).toBe(true);
    expect(afterMistakes[0].resolvedAt).toBeTruthy();
  });

  it('supports IMO Mathematics Olympiad track end-to-end and records all contest attempts even when daily quota fills mid-paper', async () => {
    const { token, userId } = await createTestUser('imo-contest');

    // Verify parameterized IMO items resolve valid curriculum IDs
    const imoParam = generateFreshParameterizedQuestions({
      count: 6,
      olympiadDiscipline: 'imo',
    });
    expect(imoParam).toHaveLength(6);
    const mathTopicIds = new Set(
      CURRICULUM_DATA.find((s) => s.id === 'math')!.chapters.flatMap((c) => c.topics.map((t) => t.id))
    );
    for (const item of imoParam) {
      expect(item.subjectId).toBe('math');
      expect(mathTopicIds.has(item.topicId)).toBe(true);
      const resolved = resolveParameterizedQuestionById(item.id);
      expect(resolved).toBeDefined();
      expect(gradeQuestionAnswer(resolved!, resolved!.correctAnswer)).toBe(true);
    }

    // Consume 23 of the 25 daily practice slots before starting a 5-question IMO contest
    const fillerPool = MASTER_QUESTION_BANK.filter((q) => q.subjectId === 'physics').slice(0, 23);
    for (let i = 0; i < fillerPool.length; i++) {
      const fq = fillerPool[i];
      const r = await request(app)
        .post('/api/practice/submit-attempt')
        .set('Authorization', `Bearer ${token}`)
        .send({
          attemptId: `pre-quota-${i}-${Date.now()}`,
          questionId: fq.id,
          subjectId: fq.subjectId,
          topicId: fq.topicId,
          difficulty: fq.difficulty,
          questionText: fq.questionText,
          selectedAnswer: fq.correctAnswer,
          correctAnswer: Array.isArray(fq.correctAnswer) ? fq.correctAnswer.join(', ') : fq.correctAnswer,
          isCorrect: true,
          explanation: fq.explanation,
          solvingTimeSeconds: 10,
          hintsRevealedCount: 0,
        });
      expect(r.status).toBe(200);
    }

    const startRes = await request(app)
      .post('/api/learning/contest/start')
      .set('Authorization', `Bearer ${token}`)
      .send({
        track: 'imo',
        durationMinutes: 30,
        questionCount: 5,
      });
    expect(startRes.status).toBe(200);
    expect(startRes.body.track).toBe('imo');
    expect(startRes.body.questions).toHaveLength(5);

    // Answer first 4 correctly and 5th wrong (slots 24 & 25 earn XP; slots 26..28 are over-quota -> 0 XP but still persisted!)
    const answers: Record<string, any> = {};
    startRes.body.questions.forEach((sanitizedQ: any, idx: number) => {
      const full =
        findMasterQuestionById(sanitizedQ.id) || resolveParameterizedQuestionById(sanitizedQ.id)!;
      answers[sanitizedQ.id] = idx < 4 ? full.correctAnswer : '__WRONG_CONTEST_ANS__';
    });

    const submitRes = await request(app)
      .post('/api/learning/contest/submit')
      .set('Authorization', `Bearer ${token}`)
      .send({
        contestId: startRes.body.contestId,
        track: 'imo',
        questionIds: startRes.body.questions.map((q: any) => q.id),
        answers,
        timeSpentSeconds: 120,
      });
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.correctCount).toBe(4);
    expect(submitRes.body.totalXpEarned).toBe(10); // Only remaining 2 daily-allowance slots earned 5 XP each

    // All 23 + 5 = 28 attempts and the 5th-question mistake MUST be persisted
    const allAttempts = Database.getUserAttempts(userId);
    expect(allAttempts.length).toBe(28);
    const mistakes = Database.getMistakes(userId);
    expect(mistakes.some((m) => m.questionId === startRes.body.questions[4].id)).toBe(true);
  });

  it('isolates topic mastery in AdaptiveAnalyticsEngine without leaking chapter-wide concepts across sibling topics', async () => {
    const { token, userId } = await createTestUser('analytics-isolation');
    const q = findMasterQuestionById('q-phys-we-01') || MASTER_QUESTION_BANK.find((item) => item.subjectId === 'physics')!;

    await request(app)
      .post('/api/practice/submit-attempt')
      .set('Authorization', `Bearer ${token}`)
      .send({
        attemptId: `iso-att-${Date.now()}`,
        questionId: q.id,
        subjectId: q.subjectId,
        topicId: q.topicId,
        conceptId: q.conceptId,
        difficulty: q.difficulty,
        questionText: q.questionText,
        selectedAnswer: '__WRONG__',
        correctAnswer: Array.isArray(q.correctAnswer) ? q.correctAnswer.join(', ') : q.correctAnswer,
        isCorrect: false,
        explanation: q.explanation,
        solvingTimeSeconds: 25,
        hintsRevealedCount: 0,
      });

    const dashboard = AdaptiveAnalyticsEngine.getDashboard(userId);
    // Physics should be included in dashboard.topicDetails now that user has physics attempts
    expect(dashboard.topicDetails.some((td) => td.subjectId === 'physics')).toBe(true);

    // Every topic detail's concepts array must strictly belong to that topicId
    for (const td of dashboard.topicDetails) {
      for (const c of td.concepts) {
        expect(c.topicId).toBe(td.topicId);
      }
    }

    // Repeated mistake concepts should carry human-readable titles, not raw IDs
    expect(dashboard.mistakeAnalytics.repeatedMistakeConcepts.length).toBeGreaterThan(0);
    expect(dashboard.mistakeAnalytics.repeatedMistakeConcepts[0].conceptTitle).not.toMatch(/^concept-/);
  });
});
