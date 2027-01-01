import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';

const hasCloudSqlConfig = Boolean(
  process.env.LEARNCO_RUN_CLOUD_SQL_INTEGRATION === 'true' &&
  process.env.SQL_HOST && process.env.SQL_USER &&
  process.env.SQL_PASSWORD && process.env.SQL_DB_NAME
);

describe.skipIf(!hasCloudSqlConfig)('Cloud SQL persistence and adaptive progress restart integration', () => {
  const sqlEnv = {
    ...process.env,
    NODE_ENV: 'production',
    LEARNCO_JSON_FALLBACK: 'false',
    FIREBASE_ADMIN_DISABLED: 'true',
  };

  function run(script: string): string {
    const result = spawnSync(
      process.execPath,
      ['--import', 'tsx', '--input-type=module', '-e', script],
      { cwd: process.cwd(), env: sqlEnv, encoding: 'utf8', timeout: 60_000 }
    );
    expect(result.status, result.stderr).toBe(0);
    return result.stdout.trim();
  }

  it('restores a bank-graded attempt and its adaptive mastery after a process restart', () => {
    const created = JSON.parse(run(`
      import { randomUUID } from 'node:crypto';
      import { Database } from './server/db.ts';
      import { XpEngine } from './server/xpEngine.ts';
      import { MASTER_QUESTION_BANK } from './server/data/questionBankData.ts';
      import { persistFullUserRecordToSql } from './src/db/persistence.ts';
      import { checkSqlHealth, closeSqlPool } from './src/db/index.ts';

      const health = await checkSqlHealth();
      if (!health.configured || !health.ok) throw new Error('Configured Cloud SQL is not healthy');
      const question = MASTER_QUESTION_BANK.find((item) =>
        item.subjectId === 'math' && Boolean(item.conceptId) && item.correctAnswer !== undefined
      );
      if (!question) throw new Error('No concept-linked mathematics question is available');

      const { user } = Database.createUser({
        email: 'cloudsql-restart-' + randomUUID() + '@example.invalid',
        password: 'IntegrationOnly-Valid-Password-123',
        fullName: 'Cloud SQL Integration Learner',
        authProvider: 'email',
      });
      await persistFullUserRecordToSql(
        user,
        Database.getProfile(user.id),
        Database.getGamification(user.id),
        Database.getSettings(user.id)
      );
      const attempt = await XpEngine.submitAttempt(user.id, {
        attemptId: 'cloudsql-attempt-' + randomUUID(),
        questionId: question.id,
        subjectId: question.subjectId,
        topicId: question.topicId,
        difficulty: question.difficulty,
        questionText: question.questionText,
        selectedAnswer: question.correctAnswer,
        correctAnswer: question.correctAnswer,
        explanation: question.explanation,
        solvingTimeSeconds: 25,
        hintsRevealedCount: 0,
      });
      if (!attempt.isCorrect) throw new Error('Bank-graded integration attempt was not correct');
      console.log(JSON.stringify({ userId: user.id, conceptId: question.conceptId, questionId: question.id }));
      await closeSqlPool();
    `));

    const restored = JSON.parse(run(`
      import { Database } from './server/db.ts';
      import { AdaptiveAnalyticsEngine } from './server/services/adaptiveAnalyticsEngine.ts';
      import { checkSqlHealth, closeSqlPool } from './src/db/index.ts';

      const health = await checkSqlHealth();
      if (!health.ok) throw new Error('Cloud SQL was not reachable after process restart');
      const hydrated = await Database.hydrateFromSql(true);
      if (!hydrated) throw new Error('Cloud SQL hydration failed after process restart');
      const userId = ${JSON.stringify('USER_ID_PLACEHOLDER')};
      const conceptId = ${JSON.stringify('CONCEPT_ID_PLACEHOLDER')};
      const attempts = Database.getUserAttempts(userId);
      const mastery = AdaptiveAnalyticsEngine.calculateConceptMasteries(userId, {
        attempts,
        mistakes: Database.getMistakes(userId),
      }).find((item) => item.conceptId === conceptId);
      console.log(JSON.stringify({
        hydrated,
        attemptCount: attempts.filter((item) => item.questionId === ${JSON.stringify('QUESTION_ID_PLACEHOLDER')}).length,
        masteryAttempts: mastery?.attemptsCount ?? 0,
      }));
      await closeSqlPool();
    `.replace('USER_ID_PLACEHOLDER', created.userId)
      .replace('CONCEPT_ID_PLACEHOLDER', created.conceptId)
      .replace('QUESTION_ID_PLACEHOLDER', created.questionId)));

    expect(restored).toEqual({ hydrated: true, attemptCount: 1, masteryAttempts: 1 });
  });
});
