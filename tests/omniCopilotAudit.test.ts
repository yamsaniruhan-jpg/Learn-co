import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';

const geminiMocks = vi.hoisted(() => ({
  generateContent: vi.fn(),
  generateContentStream: vi.fn(),
}));

vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    models = {
      generateContent: geminiMocks.generateContent,
      generateContentStream: geminiMocks.generateContentStream,
    };
  },
  ThinkingLevel: {
    LOW: 'LOW',
    MEDIUM: 'MEDIUM',
    HIGH: 'HIGH',
    MINIMAL: 'MINIMAL',
  },
}));

import { Database } from '../server/db';
import { ModelRouter } from '../server/services/modelRouter';
import { RagEngine } from '../server/services/ragEngine';
import { CopilotGateway } from '../server/services/copilotGateway';
import { CopilotToolRegistry } from '../server/services/copilotTools';
import { AiCostControlService } from '../server/services/aiCostControlService';
import { CopilotClient } from '../src/services/copilotClient';

let app: Express;
let token = '';
let userId = '';

const auth = () => ({ Authorization: `Bearer ${token}` });

describe('Omni Copilot Comprehensive Audit Regression Suite', () => {
  beforeAll(async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-gemini-key');
    vi.stubEnv('FIREBASE_ADMIN_DISABLED', 'true');
    const serverModule = await import('../server');
    app = await serverModule.createApp();

    const signupRes = await request(app).post('/api/auth/signup').send({
      email: `copilot-audit-${Date.now()}@example.test`,
      password: 'Password123',
      fullName: 'Copilot Auditor',
    });
    expect(signupRes.status).toBe(201);
    token = signupRes.body.token;
    userId = signupRes.body.user.id;
  }, 60000);

  beforeEach(() => {
    geminiMocks.generateContent.mockReset();
    geminiMocks.generateContentStream.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('Conversation creation, context inheritance, and CRUD hygiene', () => {
    it('inherits mode, learnerLevel, and subjectId across turns and normalizes auto-generated titles', async () => {
      const createRes = await request(app)
        .post('/api/copilot/conversations')
        .set(auth())
        .send({
          title: 'New Socratic Chat',
          mode: 'exam_solver',
          learnerLevel: 'advanced',
          subjectId: 'physics',
        });

      expect(createRes.status).toBe(201);
      const convId = createRes.body.conversation.id as string;
      expect(createRes.body.conversation.subjectId).toBe('physics');

      const gwSpy = vi.spyOn(CopilotGateway, 'generate').mockResolvedValueOnce({
        reply: '**Answer:** Use conservation of momentum.\n**Step-by-step:**\n1. Set total p_i = p_f.\n**Check yourself:** Is external net force zero?',
        modelUsed: 'gemini-4-hydrogen',
        citations: [],
        toolCalls: [],
        creditsCharged: 1,
        creditsRemaining: 99,
      });

      const chatRes = await request(app)
        .post('/api/copilot/chat')
        .set(auth())
        .send({
          conversationId: convId,
          prompt: '  Explain   elastic   collisions   in two dimensions  ',
        });

      expect(chatRes.status).toBe(200);
      expect(gwSpy).toHaveBeenCalledOnce();
      const gwCall = gwSpy.mock.calls[0][0];
      expect(gwCall.mode).toBe('exam_solver');
      expect(gwCall.learnerLevel).toBe('advanced');
      expect(gwCall.context?.subjectId).toBe('physics');

      const detailRes = await request(app)
        .get(`/api/copilot/conversations/${convId}`)
        .set(auth());
      expect(detailRes.status).toBe(200);
      expect(detailRes.body.conversation.title).not.toContain('   ');
      expect(detailRes.body.conversation.title).toMatch(/^Explain elastic collisions/);
      expect(detailRes.body.messages).toHaveLength(2);
    });

    it('renames, pins, exports, clears, and returns consistent 404 on missing conversations', async () => {
      const created = await request(app)
        .post('/api/copilot/conversations')
        .set(auth())
        .send({ title: 'Calculus Session', mode: 'conceptual_explainer', learnerLevel: 'beginner' });
      const convId = created.body.conversation.id as string;

      const patchRes = await request(app)
        .patch(`/api/copilot/conversations/${convId}`)
        .set(auth())
        .send({ title: 'Improper Integrals', pinned: true, subjectId: 'math' });
      expect(patchRes.status).toBe(200);
      expect(patchRes.body.conversation.title).toBe('Improper Integrals');
      expect(patchRes.body.conversation.pinned).toBe(true);
      expect(patchRes.body.conversation.subjectId).toBe('math');

      const exportRes = await request(app).get('/api/copilot/history/export').set(auth());
      expect(exportRes.status).toBe(200);
      expect(exportRes.body.data.history.some((entry: any) => entry.conversation.id === convId)).toBe(true);

      const clearMissing = await request(app)
        .post('/api/copilot/conversations/missing-conv-id/clear')
        .set(auth());
      expect(clearMissing.status).toBe(404);

      const delRes = await request(app)
        .delete(`/api/copilot/conversations/${convId}`)
        .set(auth());
      expect(delRes.status).toBe(200);

      const afterDelete = await request(app)
        .get(`/api/copilot/conversations/${convId}`)
        .set(auth());
      expect(afterDelete.status).toBe(404);
    });
  });

  describe('Subject-aware RAG and learner-level prompt adaptation', () => {
    it('tailors system instructions by learner level and active subject', () => {
      const beginnerPrompt = ModelRouter.buildSystemPrompt('socratic_hint', 'beginner', 'high', false, 'math');
      const advancedPrompt = ModelRouter.buildSystemPrompt('exam_solver', 'advanced', 'low', false, 'physics');
      const examPrompt = ModelRouter.buildSystemPrompt('exam_solver', 'exam_focused', 'medium', false, 'chemistry');

      expect(beginnerPrompt).toContain('Subject Focus: `math`');
      expect(beginnerPrompt).toContain('everyday physical analogies');
      expect(advancedPrompt).toContain('Subject Focus: `physics`');
      expect(advancedPrompt).toContain('university/research rigor');
      expect(examPrompt).toContain('Subject Focus: `chemistry`');
      expect(examPrompt).toContain('common distractor traps');
    });

    it('indexes Creator Studio summary & notes resources and boosts matching subject chunks', () => {
      Database.createResource(userId, {
        title: 'Eigenvalue Notes Pack',
        resourceType: 'notes',
        content: {
          sections: [
            {
              heading: 'Characteristic Polynomial',
              keyPoints: ['Solve det(A - lambda I) = 0 to find eigenvalues'],
            },
          ],
        },
        tags: ['math', 'linear algebra'],
      });
      Database.createResource(userId, {
        title: 'Thermodynamics Summary Sheet',
        resourceType: 'summary',
        content: {
          rawText: 'Entropy increases in irreversible adiabatic processes and Gibbs free energy governs spontaneity.',
        },
        tags: ['physics'],
      });

      const ragNotes = RagEngine.retrieveContext(userId, 'characteristic polynomial eigenvalues', { subjectId: 'math' }, 4);
      expect(ragNotes.chunks.some((c) => c.title === 'Eigenvalue Notes Pack')).toBe(true);

      const ragSummary = RagEngine.retrieveContext(userId, 'entropy adiabatic Gibbs', { subjectId: 'physics' }, 4);
      expect(ragSummary.chunks.some((c) => c.title === 'Thermodynamics Summary Sheet')).toBe(true);
    });

    it('isolates shared semantic cache by explicit selectedModel', async () => {
      geminiMocks.generateContent
        .mockResolvedValueOnce({
          text: '**Answer:** Model H response.\n**Step-by-step:**\n1. Use Newton 2nd law.\n**Check yourself:** Check units.',
          usageMetadata: { promptTokenCount: 20, candidatesTokenCount: 30 },
        })
        .mockResolvedValueOnce({
          text: '**Answer:** Model FL response.\n**Step-by-step:**\n1. Use F = ma.\n**Check yourself:** Units N.',
          usageMetadata: { promptTokenCount: 20, candidatesTokenCount: 30 },
        });

      const uniquePrompt = `Explain Faraday electromagnetic induction ${Date.now()}`;
      const r1 = await CopilotGateway.generate({
        userId,
        prompt: uniquePrompt,
        mode: 'conceptual_explainer',
        learnerLevel: 'intermediate',
        selectedModel: 'gemini-4-hydrogen',
      });
      const r2 = await CopilotGateway.generate({
        userId,
        prompt: uniquePrompt,
        mode: 'conceptual_explainer',
        learnerLevel: 'intermediate',
        selectedModel: 'gemini-3.1-flash-lite',
      });

      expect(r1.modelUsed).toBe('gemini-4-hydrogen');
      expect(r2.modelUsed).toBe('gemini-3.1-flash-lite');
      expect(r2.fromCache).toBeFalsy();
      expect(geminiMocks.generateContent).toHaveBeenCalledTimes(2);
    });
  });

  describe('Streaming integrity, cancellation, and error rollback', () => {
    it('aborts cleanly without returning MODEL_UNAVAILABLE or saving an orphaned message', async () => {
      const convRes = await request(app)
        .post('/api/copilot/conversations')
        .set(auth())
        .send({ title: 'Abort Test' });
      const convId = convRes.body.conversation.id as string;

      const controller = new AbortController();
      vi.spyOn(AiCostControlService, 'reserveForRequest').mockResolvedValueOnce({
        userId,
        feature: 'copilot_chat',
        reservedAmount: 1,
        alreadyReserved: false,
        accountBalance: 99,
      });
      const recordSpy = vi.spyOn(AiCostControlService, 'recordUsageOutcome').mockResolvedValue({
        creditsRemaining: 100,
      } as any);

      geminiMocks.generateContentStream.mockImplementationOnce(async () => {
        controller.abort();
        return (async function* () {
          yield { text: 'should not complete' };
        })();
      });

      const res = await CopilotGateway.generateStream(
        { userId, conversationId: convId, prompt: 'Derive Bayes theorem carefully' },
        { signal: controller.signal, onToken: vi.fn() }
      );

      expect(res.aborted).toBe(true);
      expect(res.modelUsed).toBe('cancelled');
      expect(recordSpy).toHaveBeenCalledWith(expect.objectContaining({ errorCode: 'CANCELLED', success: false }));
    });

    it('stops immediately without splicing a second response on mid-stream failure and rolls back /stream user message', async () => {
      const beforeQuota = (await request(app).get('/api/copilot/quota').set(auth())).body.quota.used;

      geminiMocks.generateContentStream.mockResolvedValueOnce(
        (async function* () {
          yield { text: '**Answer:** Partial answer ' };
          throw new Error('Upstream stream reset');
        })()
      );

      const streamRes = await request(app)
        .post('/api/copilot/stream')
        .set(auth())
        .send({ prompt: 'Explain Laplace transform convergence properties cleanly' });

      expect(streamRes.text).toContain('Partial answer');
      expect(streamRes.text).toContain('"type":"error"');
      expect(geminiMocks.generateContent).not.toHaveBeenCalled();

      const afterQuota = (await request(app).get('/api/copilot/quota').set(auth())).body.quota.used;
      expect(afterQuota).toBe(beforeQuota);

      // Empty auto-created conversation should have been rolled back
      const convList = await request(app).get('/api/copilot/conversations').set(auth());
      expect(
        convList.body.conversations.some((c: any) => c.title.includes('Explain Laplace transform convergence'))
      ).toBe(false);
    });

    it('rolls back user message and refunds quota when generation throws policy or credit errors on /chat', async () => {
      const convRes = await request(app)
        .post('/api/copilot/conversations')
        .set(auth())
        .send({ title: 'Rollback Policy Session' });
      const convId = convRes.body.conversation.id as string;

      const beforeQuota = (await request(app).get('/api/copilot/quota').set(auth())).body.quota.used;

      const { AiCreditError } = await import('../server/services/aiCostControlService');
      vi.spyOn(CopilotGateway, 'generate').mockRejectedValueOnce(new AiCreditError('Out of credits'));

      const chatRes = await request(app)
        .post('/api/copilot/chat')
        .set(auth())
        .send({ conversationId: convId, prompt: 'Solve quadratic equations by completing the square' });

      expect(chatRes.status).toBe(402);

      const convAfter = await request(app).get(`/api/copilot/conversations/${convId}`).set(auth());
      expect(convAfter.body.messages).toEqual([]);

      const quotaAfter = (await request(app).get('/api/copilot/quota').set(auth())).body.quota.used;
      expect(quotaAfter).toBe(beforeQuota);
    });
  });

  describe('Duplicate request prevention & disconnect recovery', () => {
    it('deduplicates concurrent identical idempotencyKey requests and charges quota once', async () => {
      const beforeQuota = (await request(app).get('/api/copilot/quota').set(auth())).body.quota.used;

      let resolveGen!: (v: any) => void;
      const gwSpy = vi.spyOn(CopilotGateway, 'generate').mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveGen = resolve;
          })
      );

      const idempotencyKey = `idem-dup-${Date.now()}`;
      const p1 = request(app)
        .post('/api/copilot/chat')
        .set(auth())
        .send({ prompt: 'Compare SN1 and SN2 kinetics', idempotencyKey })
        .then((r) => r);

      await vi.waitFor(() => expect(resolveGen).toBeTypeOf('function'));

      const p2 = request(app)
        .post('/api/copilot/chat')
        .set(auth())
        .send({ prompt: 'Compare SN1 and SN2 kinetics', idempotencyKey })
        .then((r) => r);

      resolveGen({
        reply: '**Answer:** SN2 is bimolecular; SN1 is unimolecular.\n**Step-by-step:**\n1. Compare rate laws.\n**Check yourself:** What solvent favors SN2?',
        modelUsed: 'gemini-4-hydrogen',
        citations: [],
        toolCalls: [],
        creditsCharged: 1,
        creditsRemaining: 98,
      });

      const [r1, r2] = await Promise.all([p1, p2]);
      expect(r1.status).toBe(200);
      expect(r2.status).toBe(200);
      expect(gwSpy).toHaveBeenCalledOnce();
      expect(r2.body.deduplicated).toBe(true);
      expect(r2.body.conversationId).toBe(r1.body.conversationId);

      const afterQuota = (await request(app).get('/api/copilot/quota').set(auth())).body.quota.used;
      expect(afterQuota).toBe(beforeQuota + 1);

      const conv = await request(app).get(`/api/copilot/conversations/${r1.body.conversationId}`).set(auth());
      expect(conv.body.messages).toHaveLength(2);
    });

    it('CopilotClient disconnect recovery reuses idempotencyKey and ignores older assistant turns via lastKnownAssistantMessageId', async () => {
      vi.stubGlobal('localStorage', { getItem: () => 'fake-token' });
      const fetchMock = vi
        .fn()
        // 1. SSE returns truncated partial stream without "done"
        .mockResolvedValueOnce(
          new Response(
            new ReadableStream({
              start(controller) {
                controller.enqueue(new TextEncoder().encode('data: {"type":"token","content":"**Answer:** N"}\n\n'));
                controller.close();
              },
            }),
            { status: 200 }
          )
        )
        // 2. getConversation only contains OLD turn with same prefix "**Answer:** " -> must NOT match!
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              conversation: { id: 'conv-1' },
              messages: [{ id: 'msg-old', role: 'assistant', content: '**Answer:** Old turn reply' }],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        )
        // 3. Fallback /chat call should run cleanly with the same idempotencyKey
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              conversationId: 'conv-1',
              message: { id: 'msg-new', content: '**Answer:** New turn reply' },
              modelUsed: 'gemini-4-hydrogen',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        );
      vi.stubGlobal('fetch', fetchMock);

      const tokens: string[] = [];
      const doneCalls: any[] = [];
      await CopilotClient.streamMessage(
        {
          conversationId: 'conv-1',
          prompt: 'What is impulse?',
          mode: 'socratic_hint',
          learnerLevel: 'intermediate',
          idempotencyKey: 'fixed-recovery-key',
        },
        {
          onToken: (t) => tokens.push(t),
          onDone: (d) => doneCalls.push(d),
        },
        undefined,
        { recoverOnDisconnect: true, lastKnownAssistantMessageId: 'msg-old' }
      );

      expect(doneCalls).toHaveLength(1);
      expect(doneCalls[0].messageId).toBe('msg-new');
      expect(tokens.join('')).toContain('New turn reply');
      expect(fetchMock).toHaveBeenCalledTimes(3);
      const chatInit = fetchMock.mock.calls[2][1];
      expect(JSON.parse(chatInit.body).idempotencyKey).toBe('fixed-recovery-key');
    });
  });

  describe('Tool input validation, persistence, search ranking, and feedback', () => {
    it('rejects malformed tool inputs with HTTP 400 INVALID_COPILOT_TOOL_INPUT instead of throwing 500', async () => {
      const badSummary = await request(app)
        .post('/api/copilot/tools/execute')
        .set(auth())
        .send({ toolName: 'create_summary', args: { title: 'Only title' } });
      expect(badSummary.status).toBe(400);
      expect(badSummary.body.code).toBe('INVALID_COPILOT_TOOL_INPUT');

      const badFlashcards = await request(app)
        .post('/api/copilot/tools/execute')
        .set(auth())
        .send({ toolName: 'create_flashcards', args: { cards: [] } });
      expect(badFlashcards.status).toBe(400);
      expect(badFlashcards.body.code).toBe('INVALID_COPILOT_TOOL_INPUT');

      const badRemediation = await request(app)
        .post('/api/copilot/tools/execute')
        .set(auth())
        .send({ toolName: 'schedule_adaptive_remediation', args: { conceptOrTopicTitle: 'Optics' } });
      expect(badRemediation.status).toBe(400);
      expect(badRemediation.body.code).toBe('INVALID_COPILOT_TOOL_INPUT');
    });

    it('persists tool-created flashcards and ranks Creator Studio resource search results accurately', async () => {
      const execRes = await request(app)
        .post('/api/copilot/tools/execute')
        .set(auth())
        .send({
          toolName: 'create_flashcards',
          args: {
            title: 'Electrochemistry Deck',
            cards: [{ front: 'What is Nernst equation?', back: 'E = E0 - (RT/nF) ln Q' }],
          },
        });
      expect(execRes.status).toBe(200);
      expect(execRes.body.result?.resourceId).toBeTruthy();
      expect(execRes.body.artifact?.savedToCreatorId).toBe(execRes.body.result.resourceId);

      const searchMatch = await CopilotToolRegistry.executeTool(userId, 'search_creator_resources', {
        query: 'Nernst Electrochemistry',
      });
      expect(searchMatch.result.count).toBeGreaterThanOrEqual(1);
      expect(searchMatch.result.hits[0].title).toBe('Electrochemistry Deck');

      const searchNoMatch = await CopilotToolRegistry.executeTool(userId, 'search_creator_resources', {
        query: 'zzzznonexistentxyztoken123',
      });
      expect(searchNoMatch.result.count).toBe(0);
    });

    it('ranks mentors using requested subjectId and stores feedback cleanly offline', async () => {
      const mentorsRes = await CopilotToolRegistry.executeTool(userId, 'recommend_mentors', {
        subjectId: 'physics',
        limit: 2,
      });
      expect(mentorsRes.result.mentors.length).toBeGreaterThan(0);

      const badFeedback = await request(app)
        .post('/api/copilot/feedback')
        .set(auth())
        .send({ messageId: 'm1', rating: 'invalid_rating' });
      expect(badFeedback.status).toBe(400);

      const goodFeedback = await request(app)
        .post('/api/copilot/feedback')
        .set(auth())
        .send({ messageId: 'm-audit-1', rating: 'helpful', comment: 'Clear hint steps!' });
      expect(goodFeedback.status).toBe(200);

      const historyRes = await request(app).get('/api/copilot/history').set(auth());
      expect(historyRes.status).toBe(200);
      expect(historyRes.body.history.some((f: any) => f.id === 'm-audit-1' && f.feedback === 'helpful')).toBe(true);
    });
  });
});
