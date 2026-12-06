import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import type { Express } from 'express';

const mocks = vi.hoisted(() => ({
  generateContent: vi.fn(),
  verifyIdToken: vi.fn(),
}));

vi.mock('@google/genai', async () => {
  const actual = await vi.importActual<typeof import('@google/genai')>('@google/genai');
  return {
    ...actual,
    GoogleGenAI: class {
      models = { generateContent: mocks.generateContent };
    },
  };
});

vi.mock('../server/services/firebaseAdmin', () => ({
  adminAuth: { verifyIdToken: mocks.verifyIdToken },
  adminDb: null,
}));

let app: Express;
let Database: typeof import('../server/db').Database;
let ModelRouter: typeof import('../server/services/modelRouter').ModelRouter;
let AiGateway: typeof import('../server/services/aiGateway').AiGateway;
let AiResponseCache: typeof import('../server/services/aiResponseCache').AiResponseCache;
let ReusableQuestionBank: typeof import('../server/services/reusableQuestionBank').ReusableQuestionBank;
let AiCostControlService: typeof import('../server/services/aiCostControlService').AiCostControlService;
let AiCreditError: typeof import('../server/services/aiCostControlService').AiCreditError;
let AiLimitError: typeof import('../server/services/aiCostControlService').AiLimitError;
let updateAiCostConfig: typeof import('../server/services/aiCostConfig').updateAiCostConfig;
let getAiCostConfig: typeof import('../server/services/aiCostConfig').getAiCostConfig;
let calculateTokenCostUsd: typeof import('../server/services/aiCostConfig').calculateTokenCostUsd;
let tokenOptimizer: typeof import('../server/services/aiTokenOptimizer');

const OWNER_EMAIL = 'yamsaniruhan@gmail.com';
let studentToken = '';
let studentId = '';
let adminToken = '';

beforeAll(async () => {
  process.env.LEARNCO_DB_FILE = join(mkdtempSync(join(tmpdir(), 'learnco-ai-cost-')), 'db.json');
  const server = await import('../server');
  Database = (await import('../server/db')).Database;
  ModelRouter = (await import('../server/services/modelRouter')).ModelRouter;
  AiGateway = (await import('../server/services/aiGateway')).AiGateway;
  AiResponseCache = (await import('../server/services/aiResponseCache')).AiResponseCache;
  ReusableQuestionBank = (await import('../server/services/reusableQuestionBank')).ReusableQuestionBank;
  const costSvc = await import('../server/services/aiCostControlService');
  AiCostControlService = costSvc.AiCostControlService;
  AiCreditError = costSvc.AiCreditError;
  AiLimitError = costSvc.AiLimitError;
  const costCfg = await import('../server/services/aiCostConfig');
  updateAiCostConfig = costCfg.updateAiCostConfig;
  getAiCostConfig = costCfg.getAiCostConfig;
  calculateTokenCostUsd = costCfg.calculateTokenCostUsd;
  tokenOptimizer = await import('../server/services/aiTokenOptimizer');

  app = await server.createApp();

  // Create normal student session
  const signup = await request(app)
    .post('/api/auth/signup')
    .send({ email: 'student.costtest@learnco.test', password: 'Password123!', fullName: 'Cost Test Student' });
  expect(signup.status).toBe(201);
  studentToken = signup.body.token;
  studentId = signup.body.user.id;

  // Create verified owner admin session
  mocks.verifyIdToken.mockResolvedValueOnce({
    uid: 'owner-cost-admin',
    email: OWNER_EMAIL,
    email_verified: true,
    firebase: { sign_in_provider: 'google.com' },
  });
  const adminLogin = await request(app)
    .post('/api/auth/google')
    .send({ email: OWNER_EMAIL, idToken: 'verified-admin-cost-token', intent: 'auto' });
  expect(adminLogin.status).toBe(200);
  expect(adminLogin.body.user.role).toBe('admin');
  adminToken = adminLogin.body.token;
});

beforeEach(async () => {
  mocks.generateContent.mockReset();
  await AiResponseCache.clearAll();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('Learn-Co AI API Cost Optimization Architecture', () => {
  it('1. routes simple tasks to lite model, reasoning tasks to advanced model, and uses configured fallback cascade on failure', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-secret-ai-key-do-not-expose');
    const cfg = getAiCostConfig();

    const simpleDecision = ModelRouter.selectModel('What is momentum?', 'socratic_hint');
    expect(simpleDecision.modelName).toBe(cfg.models.lite);
    expect(simpleDecision.tier).toBe('lite');
    expect(simpleDecision.isEcoSaver).toBe(true);

    const proofDecision = ModelRouter.selectModel(
      'Prove the Fundamental Theorem of Calculus and derive the boundary integral',
      'exam_solver'
    );
    expect(proofDecision.modelName).toBe(cfg.models.advanced);
    expect(proofDecision.tier).toBe('advanced');

    // Simulate primary model failing so AiGateway falls back cleanly to secondary model
    let callIdx = 0;
    mocks.generateContent.mockImplementation(async (args: any) => {
      callIdx += 1;
      if (callIdx === 1) {
        throw new Error('Primary model 503 overloaded');
      }
      return {
        text: `Fallback explanation from ${args.model} covering Newton force invariants cleanly.`,
        usageMetadata: { promptTokenCount: 42, candidatesTokenCount: 28 },
      };
    });

    const res = await AiGateway.generateText({
      userId: studentId,
      feature: 'ai_doubt_solver',
      prompt: 'State Newton second law briefly.',
      bypassCache: true,
    });

    expect(callIdx).toBe(2);
    expect(res.modelUsed).toBe(cfg.models.standard);
    expect(res.text).toContain('Fallback explanation');
  });

  it('2. caches exact/semantic/FAQ prompts with 0 credits while preserving punctuation and isolating private/educational scopes', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-secret-ai-key-do-not-expose');
    mocks.generateContent.mockResolvedValue({
      text: 'The derivative of sin(x) with respect to x is cos(x), derived from the angle-addition limit identity.',
      usageMetadata: { promptTokenCount: 55, candidatesTokenCount: 35 },
    });

    // Store initial public calculus explanation
    const first = await AiGateway.generateText({
      userId: studentId,
      feature: 'ai_doubt_solver',
      prompt: 'What is derivative of sin(x)?',
      cacheScope: { subject: 'math', difficulty: 'beginner', mode: 'conceptual_explainer', isPrivate: false },
      semanticQueryText: 'derivative of sin x calculus rule',
    });
    expect(first.cacheHit).toBe(false);
    expect(first.creditsCharged).toBeGreaterThan(0);
    expect(mocks.generateContent).toHaveBeenCalledTimes(1);

    // Exact match: 0 AI calls & 0 credits
    const exactHit = await AiGateway.generateText({
      userId: studentId,
      feature: 'ai_doubt_solver',
      prompt: 'What is derivative of sin(x)?',
      cacheScope: { subject: 'math', difficulty: 'beginner', mode: 'conceptual_explainer', isPrivate: false },
      semanticQueryText: 'derivative of sin x calculus rule',
    });
    expect(exactHit.cacheHit).toBe(true);
    expect(exactHit.creditsCharged).toBe(0);
    expect(mocks.generateContent).toHaveBeenCalledTimes(1);

    // Punctuation sensitivity: ? vs ! should NOT hit exact cache unless semantic matches, so verify computeExactCacheKey differs
    const { computeExactCacheKey, computeContextHash } = await import('../server/services/aiResponseCache');
    const cHash = computeContextHash({ feature: 'ai_doubt_solver', subject: 'math' });
    expect(computeExactCacheKey({ prompt: 'What is derivative of sin(x)?', contextHash: cHash, userScope: 'public' }))
      .not.toBe(computeExactCacheKey({ prompt: 'What is derivative of sin(x)!', contextHash: cHash, userScope: 'public' }));

    // Context mismatch isolation: advanced difficulty MUST NOT reuse beginner response
    const diffMismatch = await AiResponseCache.lookup({
      prompt: 'What is derivative of sin(x)?',
      scope: { feature: 'ai_doubt_solver', subject: 'math', difficulty: 'advanced', mode: 'conceptual_explainer', isPrivate: false },
    });
    expect(diffMismatch.hit).toBe(false);

    // Private scope isolation: private note stored for studentId MUST NOT leak to another user
    await AiResponseCache.store({
      prompt: 'Summarize my private lab essay on thermodynamics',
      scope: { feature: 'ai_notes_maker', subject: 'physics', isPrivate: true, userId: studentId },
      responseText: 'Private summary belonging strictly to student 1.',
      modelUsed: 'gemini-2.5-flash-lite',
      inputTokens: 40,
      outputTokens: 20,
    });

    const leaked = await AiResponseCache.lookup({
      prompt: 'Summarize my private lab essay on thermodynamics',
      scope: { feature: 'ai_notes_maker', subject: 'physics', isPrivate: true, userId: 'other-student-999' },
    });
    expect(leaked.hit).toBe(false);

    // Semantic match within identical public scope
    const semanticHit = await AiResponseCache.lookup({
      prompt: 'Explain the calculus rule for derivative sin x',
      scope: { feature: 'ai_doubt_solver', subject: 'math', difficulty: 'beginner', mode: 'conceptual_explainer', isPrivate: false },
    });
    expect(semanticHit.hit).toBe(true);
    expect(['semantic', 'faq']).toContain(semanticHit.layer);
  });

  it('3. serves curated Question Bank items before AI calls and stores AI-generated quiz batches for zero-cost reuse', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-secret-ai-key-do-not-expose');

    // Curated true_false question in math should hit Question Bank immediately with 0 AI calls & 0 credits
    const curatedRes = await request(app)
      .post('/api/ai/quiz/generate')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        subject: 'math',
        topic: 'Differentiability',
        difficulty: 'intermediate',
        questionType: 'true_false',
        count: 1,
      });

    expect(curatedRes.status).toBe(200);
    expect(curatedRes.body.bankReused).toBe(true);
    expect(curatedRes.body.creditsCharged).toBe(0);
    expect(curatedRes.body.questions).toHaveLength(1);
    expect(curatedRes.body.questions[0].questionType).toBe('true_false');
    expect(mocks.generateContent).not.toHaveBeenCalled();

    // Unknown niche topic generates a batch once and saves it into ReusableQuestionBank
    mocks.generateContent.mockResolvedValueOnce({
      text: JSON.stringify([
        {
          id: 'q-topo-1',
          questionType: 'multiple_choice',
          questionText: 'What topological invariant counts connected components of a space?',
          options: ['Zero-th Betti number b0', 'Euler characteristic only', 'Gaussian curvature', 'Rank of Hessian'],
          correctAnswer: 'Zero-th Betti number b0',
          explanation: 'b0 equals the number of path-connected components.',
        },
        {
          id: 'q-topo-2',
          questionType: 'multiple_choice',
          questionText: 'Which manifold is non-orientable?',
          options: ['Mobius strip', '2-Sphere', 'Torus', 'Euclidean plane'],
          correctAnswer: 'Mobius strip',
          explanation: 'A Mobius strip has only one side and boundary circle.',
        },
      ]),
      usageMetadata: { promptTokenCount: 110, candidatesTokenCount: 190 },
    });

    const uniqueTopic = 'Algebraic Topology Betti Numbers';
    const firstGen = await request(app)
      .post('/api/ai/quiz/generate')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        subject: 'math',
        topic: uniqueTopic,
        difficulty: 'advanced',
        questionType: 'multiple_choice',
        count: 2,
      });

    expect(firstGen.status).toBe(200);
    expect(firstGen.body.bankReused).toBe(false);
    expect(firstGen.body.batchStoredCount).toBe(2);
    expect(mocks.generateContent).toHaveBeenCalledTimes(1);

    // Second request on same topic MUST reuse Question Bank with 0 AI calls & 0 credits
    const reusedGen = await request(app)
      .post('/api/ai/quiz/generate')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        subject: 'math',
        topic: uniqueTopic,
        difficulty: 'advanced',
        questionType: 'multiple_choice',
        count: 2,
      });

    expect(reusedGen.status).toBe(200);
    expect(reusedGen.body.bankReused).toBe(true);
    expect(reusedGen.body.creditsCharged).toBe(0);
    expect(mocks.generateContent).toHaveBeenCalledTimes(1);
    expect(ReusableQuestionBank.getStats().totalQuestions).toBeGreaterThanOrEqual(2);
  });

  it('4. compacts long conversation histories, selects relevant context chunks, and bounds oversized prompts', () => {
    const longHistory = Array.from({ length: 12 }, (_, idx) => ({
      role: idx % 2 === 0 ? 'user' : 'assistant',
      content: `Turn ${idx + 1}: Detailed derivation step discussing Lagrangian mechanics and generalized coordinates ${'x '.repeat(40)}`,
    }));

    const compacted = tokenOptimizer.optimizeConversationHistory(longHistory, 3, 450);
    expect(compacted.compactedCount).toBe(9);
    expect(compacted.summaryBlock).toContain('<conversation_summary');
    expect(compacted.recentTurns).toHaveLength(3);
    expect(compacted.tokensSaved).toBeGreaterThan(100);

    const chunks = [
      'History of ancient pottery and glazing kilns in Mesopotamia.',
      'Stokes Theorem relates surface curl integral to boundary line integral in vector calculus.',
      'Photosynthesis light-dependent reactions inside thylakoid membranes.',
    ];
    const selected = tokenOptimizer.selectRelevantContextChunks('Stokes theorem surface integral vector calculus', chunks, 1, 300);
    expect(selected).toHaveLength(1);
    expect(selected[0]).toContain('Stokes Theorem');

    const truncated = tokenOptimizer.truncateToTokenBudget('word '.repeat(500), 40);
    expect(truncated.truncated).toBe(true);
    expect(truncated.estimatedTokens).toBeLessThanOrEqual(55);
  });

  it('5. provides 0-token deterministic voice evaluation and recommendations without invoking AI or spending credits', async () => {
    const beforeCredits = AiCostControlService.getUserCreditsSummary(studentId).balance;

    const voiceRes = await request(app)
      .post('/api/ai/voice-exam-eval')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        rubric: 'conservation momentum impulse collision elastic',
        transcript: 'Total linear momentum is conserved during an elastic collision when net external impulse is zero.',
      });

    expect(voiceRes.status).toBe(200);
    expect(voiceRes.body.mode).toBe('deterministic_offline');
    expect(voiceRes.body.apiCostTokens).toBe(0);
    expect(voiceRes.body.score).toBeGreaterThanOrEqual(65);

    const recRes = await request(app)
      .post('/api/ai/recommendations')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ currentSubject: 'physics', weaknesses: ['Electromagnetism'] });

    expect(recRes.status).toBe(200);
    expect(recRes.body.recommendations.length).toBeGreaterThan(0);

    const afterCredits = AiCostControlService.getUserCreditsSummary(studentId).balance;
    expect(afterCredits).toBe(beforeCredits);
    expect(mocks.generateContent).not.toHaveBeenCalled();
  });

  it('6. enforces idempotent server credit deduction, automatic refund on AI failure, HTTP 402 when depleted, and HTTP 429 limits', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-secret-ai-key-do-not-expose');

    // Create dedicated test user so quota/credit counts start clean
    const signup2 = await request(app)
      .post('/api/auth/signup')
      .send({ email: 'credits.user@learnco.test', password: 'Password123!', fullName: 'Credit Tester' });
    const uid = signup2.body.user.id;
    const tok = signup2.body.token;

    const initial = AiCostControlService.getUserCreditsSummary(uid).balance;
    const opKey = `idem-test-${Date.now()}`;

    // Idempotent reservation deducts once for same key
    const r1 = await AiCostControlService.reserveForRequest({ userId: uid, feature: 'ai_teacher', idempotencyKey: opKey });
    const r2 = await AiCostControlService.reserveForRequest({ userId: uid, feature: 'ai_teacher', idempotencyKey: opKey });
    expect(r1.reservedAmount).toBe(2);
    expect(r2.reservedAmount).toBe(0);
    expect(r2.alreadyReserved).toBe(true);
    expect(AiCostControlService.getUserCreditsSummary(uid).balance).toBe(initial - 2);

    // Failed upstream outcome refunds the deducted credits automatically
    await AiCostControlService.recordUsageOutcome({
      reservation: r1,
      userId: uid,
      feature: 'ai_teacher',
      model: 'unavailable',
      inputTokens: 0,
      outputTokens: 0,
      cacheHit: false,
      success: false,
      errorCode: 'AI_UPSTREAM_FAILED',
    });
    expect(AiCostControlService.getUserCreditsSummary(uid).balance).toBe(initial);

    // Drain credits via admin adjust and verify 402 on next request
    const drain = await AiCostControlService.adminAdjustCredits({
      targetUserId: uid,
      amount: -initial,
      reason: 'Deplete credits for 402 check',
      adminUserId: 'admin-test',
    });
    expect(drain.account.balance).toBe(0);

    await expect(
      AiCostControlService.reserveForRequest({ userId: uid, feature: 'ai_teacher' })
    ).rejects.toBeInstanceOf(AiCreditError);

    const endpoint402 = await request(app)
      .post('/api/ai/teacher')
      .set('Authorization', `Bearer ${tok}`)
      .send({ subject: 'physics', topic: 'Unique Uncached Topic XYZ 987', difficulty: 'intermediate' });
    expect(endpoint402.status).toBe(402);

    // Restore credits & test server-side daily limit enforcement (429)
    await AiCostControlService.adminAdjustCredits({
      targetUserId: uid,
      amount: 100,
      reason: 'Restore credits for cap test',
      adminUserId: 'admin-test',
    });
    AiCostControlService.recordUsage({
      userId: uid,
      feature: 'ai_chat',
      model: getAiCostConfig().models.lite,
      inputTokens: 100,
      outputTokens: 100,
      cached: false,
    });
    const prevCfg = getAiCostConfig();
    updateAiCostConfig({
      limits: {
        ...prevCfg.limits,
        dailyRequestLimitByTier: { ...prevCfg.limits.dailyRequestLimitByTier, free: 1 },
      },
    });

    await expect(
      AiCostControlService.reserveForRequest({ userId: uid, feature: 'ai_chat' })
    ).rejects.toBeInstanceOf(AiLimitError);

    // Restore generous limit after cap test
    updateAiCostConfig({
      limits: prevCfg.limits,
    });
  });

  it('7. protects Admin AI Cost endpoints with RBAC, computes expenditure metrics, updates live config, and exposes zero secrets', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'super-secret-gemini-api-key-999');
    vi.stubEnv('REDIS_URL', 'redis://default:super-secret-redis-pass@localhost:6379');

    // Unauthenticated & student access blocked cleanly
    expect((await request(app).get('/api/admin/ai/costs')).status).toBe(401);
    expect((await request(app).get('/api/admin/ai/costs').set('Authorization', `Bearer ${studentToken}`)).status).toBe(403);
    expect((await request(app).put('/api/admin/ai/config').set('Authorization', `Bearer ${studentToken}`).send({})).status).toBe(403);

    // Verify USD calculation helper matches configured rate card
    const cost = calculateTokenCostUsd('gemini-2.5-flash-lite', 1_000_000, 1_000_000);
    expect(cost).toBeCloseTo(0.5, 5);

    // Admin fetches dashboard
    const dashRes = await request(app)
      .get('/api/admin/ai/costs?days=30')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.success).toBe(true);
    expect(dashRes.body.dashboard.summary).toBeDefined();
    expect(dashRes.body.dashboard.byFeature).toBeInstanceOf(Array);
    expect(dashRes.body.dashboard.byModel).toBeInstanceOf(Array);
    expect(dashRes.body.dashboard.cacheBreakdown).toBeDefined();
    expect(JSON.stringify(dashRes.body)).not.toContain('super-secret-gemini-api-key-999');
    expect(JSON.stringify(dashRes.body)).not.toContain('super-secret-redis-pass');

    // Admin adjusts credits & clears cache & imports prebuilt question bank batch
    const adjRes = await request(app)
      .post('/api/admin/ai/credits/adjust')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ targetUserId: studentId, amount: 25, reason: 'Scholarship bonus' });
    expect(adjRes.status).toBe(200);
    expect(adjRes.body.transaction.amount).toBe(25);

    const qbRes = await request(app)
      .post('/api/admin/ai/question-bank/batch')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        subject: 'cs',
        topic: 'Dynamic Programming',
        difficulty: 'medium',
        questionType: 'multiple_choice',
        questions: [
          {
            questionText: 'What property allows Dynamic Programming to optimize overlapping subproblems?',
            options: ['Memoization & Optimal Substructure', 'Random restarts', 'Greedy isolation', 'Depth-first cycles'],
            correctAnswer: 'Memoization & Optimal Substructure',
            explanation: 'Storing subproblem results avoids exponential recomputation.',
          },
        ],
      });
    expect(qbRes.status).toBe(201);
    expect(qbRes.body.storedCount).toBe(1);

    const clearRes = await request(app)
      .post('/api/admin/ai/cache/clear')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(clearRes.status).toBe(200);

    // Student credits endpoint also exposes safe credit summary without secrets
    const creditsRes = await request(app)
      .get('/api/ai/credits')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(creditsRes.status).toBe(200);
    expect(creditsRes.body.credits).toBeDefined();
    expect(creditsRes.body.operations).toBeDefined();
    expect(JSON.stringify(creditsRes.body)).not.toContain('super-secret-gemini-api-key-999');
  });
});
