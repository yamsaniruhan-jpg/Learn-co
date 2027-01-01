import { beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { Database } from '../server/db';
import { QuestionSelectionEngine } from '../server/services/questionSelectionEngine';

let app: Express;

beforeAll(async () => {
  vi.stubEnv('FIREBASE_ADMIN_DISABLED', 'true');
  vi.stubEnv('GEMINI_API_KEY', '');
  app = await (await import('../server')).createApp();
}, 60_000);

async function createMathUser() {
  const res = await request(app).post('/api/auth/signup').send({
    email: `math-e2e-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.test`,
    password: 'Password123',
    fullName: 'Mathematics E2E Learner',
  });
  expect(res.status).toBe(201);
  return { token: res.body.token as string, userId: res.body.user.id as string };
}

describe('Mathematics Learning Studio API integration', () => {
  it('starts a concept-scoped JEE Advanced session, records a mistake, remediates it and resolves it after a correct retry', async () => {
    const { token, userId } = await createMathUser();
    const auth = { Authorization: `Bearer ${token}` };

    const start = await request(app).post('/api/learning/session/start').set(auth).send({
      config: {
        subjectId: 'math',
        examTrack: 'jee_advanced',
        chapterId: 'math-ch-completion-advanced-depth',
        conceptId: 'math-advanced-derivative-extrema',
        questionCount: 100,
        timed: false,
      },
    });
    expect(start.status).toBe(200);
    const question = start.body.questions.find((item: { subjectId: string; examTracks?: string[]; options?: string[]; correctAnswer?: unknown }) =>
      item.subjectId === 'math' &&
      item.examTracks?.includes('jee_advanced') &&
      Array.isArray(item.options) && item.options.length > 1 &&
      typeof item.correctAnswer === 'string'
    );
    expect(question).toBeDefined();
    expect(question.subjectId).toBe('math');
    expect(question.examTracks).toContain('jee_advanced');

    const wrongAnswer = question.options.find((option: string) => option !== question.correctAnswer);
    const wrong = await request(app).post('/api/practice/submit-attempt').set(auth).send({
      attemptId: `math-wrong-${Date.now()}`,
      questionId: question.id,
      subjectId: question.subjectId,
      topicId: question.topicId,
      subtopicId: question.subtopicId,
      conceptId: question.conceptId,
      difficulty: question.difficulty,
      questionText: question.questionText,
      selectedAnswer: wrongAnswer,
      correctAnswer: question.correctAnswer,
      isCorrect: false,
      explanation: question.explanation,
      stepByStepSolution: question.stepByStepSolution,
      solvingTimeSeconds: 25,
      hintsRevealedCount: 1,
    });
    expect(wrong.status).toBe(200);
    expect(wrong.body.isCorrect).toBe(false);

    const secondWrong = await request(app).post('/api/practice/submit-attempt').set(auth).send({
      attemptId: `math-wrong-second-${Date.now()}`,
      questionId: question.id,
      subjectId: question.subjectId,
      topicId: question.topicId,
      subtopicId: question.subtopicId,
      conceptId: question.conceptId,
      difficulty: question.difficulty,
      questionText: question.questionText,
      selectedAnswer: wrongAnswer,
      correctAnswer: question.correctAnswer,
      isCorrect: false,
      explanation: question.explanation,
      stepByStepSolution: question.stepByStepSolution,
      solvingTimeSeconds: 22,
      hintsRevealedCount: 1,
    });
    expect(secondWrong.status).toBe(200);
    expect(secondWrong.body.isCorrect).toBe(false);

    const mistake = Database.getMistakes(userId).find((item) => item.questionId === question.id);
    expect(mistake).toBeDefined();
    expect(mistake?.resolved).toBe(false);
    expect(mistake?.mistakeCount).toBe(2);

    const weakTopics = QuestionSelectionEngine.getWeakTopics(userId);
    expect(weakTopics.some((item) => item.topicId === question.topicId)).toBe(true);

    const remediation = await request(app).post('/api/learning/session/start').set(auth).send({
      config: {
        subjectId: 'math',
        examTrack: 'jee_advanced',
        conceptId: question.conceptId,
        mode: 'mistake_remediation',
        questionCount: 1,
        timed: false,
      },
    });
    expect(remediation.status).toBe(200);
    expect(remediation.body.questions.some((item: { id: string }) => item.id === question.id)).toBe(true);

    const corrected = await request(app).post('/api/practice/submit-attempt').set(auth).send({
      attemptId: `math-correct-${Date.now()}`,
      questionId: question.id,
      subjectId: question.subjectId,
      topicId: question.topicId,
      subtopicId: question.subtopicId,
      conceptId: question.conceptId,
      difficulty: question.difficulty,
      questionText: question.questionText,
      selectedAnswer: question.correctAnswer,
      correctAnswer: question.correctAnswer,
      isCorrect: true,
      explanation: question.explanation,
      stepByStepSolution: question.stepByStepSolution,
      solvingTimeSeconds: 18,
      hintsRevealedCount: 0,
    });
    expect(corrected.status).toBe(200);
    expect(corrected.body.isCorrect).toBe(true);

    const persistedAttempts = Database.getUserAttempts(userId);
    expect(persistedAttempts.filter((item) => item.questionId === question.id)).toHaveLength(3);
    const resolvedMistake = Database.getMistakes(userId).find((item) => item.questionId === question.id);
    expect(resolvedMistake?.resolved).toBe(true);
    expect(resolvedMistake?.resolvedAt).toBeTruthy();
  });

  it('starts a timed JEE Advanced Mathematics session without widening the subject or exam-track scope', async () => {
    const { token } = await createMathUser();
    const response = await request(app).post('/api/learning/session/start')
      .set({ Authorization: `Bearer ${token}` })
      .send({
        config: {
          subjectId: 'math',
          examTrack: 'jee_advanced',
          chapterId: 'math-ch-completion-advanced-depth',
          conceptId: 'math-advanced-derivative-extrema',
          questionCount: 5,
          timed: true,
          timeLimitSeconds: 900,
        },
      });
    expect(response.status).toBe(200);
    expect(response.body.config.timed).toBe(true);
    expect(response.body.config.timeLimitSeconds).toBe(900);
    expect(response.body.questions.every((item: { subjectId: string; examTracks: string[] }) =>
      item.subjectId === 'math' && item.examTracks.includes('jee_advanced')
    )).toBe(true);
  });
});
