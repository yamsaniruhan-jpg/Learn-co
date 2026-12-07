import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';

const mocks = vi.hoisted(() => ({
  generateContent: vi.fn(),
  clientOptions: [] as any[],
}));

vi.mock('@google/genai', async () => {
  const actual = await vi.importActual<typeof import('@google/genai')>('@google/genai');
  return {
    ...actual,
    GoogleGenAI: class {
      models = { generateContent: mocks.generateContent };
      constructor(opts: any) {
        mocks.clientOptions.push(opts);
      }
    },
  };
});

import { Database } from '../server/db';
import { normalizeActiveModel, updateAiCostConfig, getAiCostConfig } from '../server/services/aiCostConfig';
import { createApp } from '../server';

describe('Creator Studio real-model slide generation & model normalization', () => {
  let app: Express;
  let token: string;

  beforeAll(async () => {
    vi.stubEnv('FIREBASE_ADMIN_DISABLED', 'true');
    app = await createApp();
    const signup = await request(app).post('/api/auth/signup').send({
      email: `creator-slides-${Date.now()}@example.test`,
      password: 'Password123',
      fullName: 'Slides Tester',
    });
    expect(signup.status).toBe(201);
    token = signup.body.token;
  }, 60_000);

  beforeEach(() => {
    mocks.generateContent.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('auto-normalizes deprecated Gemini 2.5 / flash-latest / 3.8-live IDs to active models', () => {
    expect(normalizeActiveModel('gemini-2.5-flash', 'standard')).toBe('gemini-4-hydrogen');
    expect(normalizeActiveModel('gemini-2.5-pro', 'advanced')).toBe('gemini-4-hydrogen');
    expect(normalizeActiveModel('gemini-2.5-flash-lite', 'lite')).toBe('gemini-3.1-flash-lite');
    expect(normalizeActiveModel('gemini-flash-latest', 'standard')).toBe('gemini-4-hydrogen');
    expect(normalizeActiveModel('gemini-3.8-live', 'live')).toBe('gemini-4-live');

    const updated = updateAiCostConfig({
      models: {
        lite: 'gemini-2.5-flash-lite',
        standard: 'gemini-flash-latest',
        advanced: 'gemini-2.5-pro',
        vision: 'gemini-2.5-flash',
        transcribe: 'gemini-3.5-transcribe',
        live: 'gemini-3.8-live',
      },
    });
    expect(updated.models.lite).toBe('gemini-3.1-flash-lite');
    expect(updated.models.standard).toBe('gemini-4-hydrogen');
    expect(updated.models.advanced).toBe('gemini-4-hydrogen');
    expect(updated.models.live).toBe('gemini-4-live');
    expect(getAiCostConfig().fallbackCascades.standard).not.toContain('gemini-flash-latest');
  });

  it('generates distinct topic-specific presenter slides using active Gemini models without cache collision or Hessian template', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'synthetic-live-key');

    mocks.generateContent.mockImplementation(async (req: any) => {
      const prompt = String(req?.contents || '');
      expect(req.model).toBe('gemini-4-hydrogen');
      expect(req.config?.responseMimeType).toBe('application/json');
      expect(req.config?.temperature).toBeUndefined();

      if (/quantum tunneling/i.test(prompt)) {
        return {
          text: JSON.stringify({
            title: 'Quantum Tunneling & Barrier Transmission',
            slides: [
              {
                slideNumber: 1,
                title: 'Wavefunction Decay Inside a Potential Barrier',
                subtitle: 'Schrodinger Equation Across Classic Boundaries',
                bullets: ['Exponential evanescent decay', 'Non-zero transmission amplitude T'],
                speakerNotes: 'Introduce evanescent waves when E < V0.',
                calloutFormula: '$T \\approx e^{-2\\kappa L}$',
              },
            ],
          }),
          usageMetadata: { promptTokenCount: 90, candidatesTokenCount: 160 },
        };
      }
      return {
        text: JSON.stringify({
          title: 'Cellular Respiration & ATP Synthesis',
          slides: [
            {
              slideNumber: 1,
              title: 'Glycolysis, Krebs Cycle & Oxidative Phosphorylation',
              subtitle: 'Harvesting Chemical Bond Energy',
              bullets: ['Glucose splits into pyruvate', 'Proton motive force drives ATP synthase'],
              speakerNotes: 'Trace NADH and FADH2 electron carriers to Complex I-IV.',
              calloutFormula: '$\\text{C}_6\\text{H}_{12}\\text{O}_6 + 6\\text{O}_2 \\to 6\\text{CO}_2 + 6\\text{H}_2\\text{O}$',
            },
          ],
        }),
        usageMetadata: { promptTokenCount: 95, candidatesTokenCount: 170 },
      };
    });

    const first = await request(app)
      .post('/api/creator/generate')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sourceType: 'text',
        resourceType: 'slides',
        subjectId: 'physics',
        difficulty: 'medium',
        title: 'Quantum Tunneling',
        sourceText: 'Particles penetrate potential barriers when E < V0 via evanescent wavefunctions.',
      });

    expect(first.status).toBe(201);
    expect(first.body.resource.title).toContain('Quantum Tunneling');
    expect(first.body.resource.content.slides[0].title).toContain('Wavefunction Decay');
    expect(first.body.resource.tags).toContain('ai-generated');
    expect(first.body.resource.tags).not.toContain('template-generated');

    const second = await request(app)
      .post('/api/creator/generate')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sourceType: 'text',
        resourceType: 'slides',
        subjectId: 'biology',
        difficulty: 'medium',
        title: 'Cellular Respiration',
        sourceText: 'Glycolysis and mitochondrial oxidative phosphorylation produce ATP from glucose.',
      });

    expect(second.status).toBe(201);
    expect(second.body.resource.title).toContain('Cellular Respiration');
    expect(second.body.resource.content.slides[0].title).toContain('Glycolysis');
    expect(JSON.stringify(second.body.resource)).not.toContain('Hessian');
    expect(mocks.generateContent).toHaveBeenCalledTimes(2);
    expect(mocks.clientOptions.some((o) => o?.httpOptions?.headers?.['User-Agent'] === 'aistudio-build')).toBe(true);
  });

  it('surfaces 503 GEMINI_PERMISSION_DENIED and refunds artifact quota when upstream blocks access', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'blocked-test-key');
    mocks.generateContent.mockRejectedValue(
      new Error('403 PERMISSION_DENIED: Requests to this API are blocked.')
    );

    const beforeQuota = await request(app).get('/api/creator/quota').set('Authorization', `Bearer ${token}`);
    const res = await request(app)
      .post('/api/creator/generate')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sourceType: 'text',
        resourceType: 'slides',
        subjectId: 'chemistry',
        title: 'Chemical Equilibrium',
        sourceText: 'Le Chatelier principle explains equilibrium shifts under concentration perturbations.',
      });

    expect(res.status).toBe(503);
    expect(res.body.code).toBe('GEMINI_PERMISSION_DENIED');
    expect(res.body.error).toContain('Settings > Secrets');
    expect(mocks.generateContent).toHaveBeenCalledTimes(1); // stops cascade immediately on 403

    const afterQuota = await request(app).get('/api/creator/quota').set('Authorization', `Bearer ${token}`);
    expect(afterQuota.body.quotas.artifacts.used).toBe(beforeQuota.body.quotas.artifacts.used);
  });
});
