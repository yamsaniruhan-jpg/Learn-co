import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { AiGateway, AiUnavailableError } from '../server/services/aiGateway';
import * as docExtraction from '../server/services/documentExtraction';
import { Database } from '../server/db';
import { extractJsonFromAiText, sanitizeAndValidateOutput } from '../server/routes/creatorRoutes';

let app: Express;
let aliceToken: string;
let aliceId: string;
let bobToken: string;

const authHeader = (token: string) => ({ Authorization: `Bearer ${token}` });

function buildPdfDataUrl(text: string): string {
  const escape = (s: string) => s.replace(/[()\\]/g, '\\$&');
  const stream = `BT /F1 12 Tf 72 740 Td 16 TL\n(${escape(text)}) Tj T*\nET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((body, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((offset) => {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return `data:application/pdf;base64,${Buffer.from(pdf, 'latin1').toString('base64')}`;
}

beforeAll(async () => {
  vi.stubEnv('FIREBASE_ADMIN_DISABLED', 'true');
  vi.stubEnv('GEMINI_API_KEY', 'test-creator-audit-key');
  app = await (await import('../server')).createApp();

  const aliceSignup = await request(app).post('/api/auth/signup').send({
    email: `creator-audit-alice-${Date.now()}@example.test`,
    password: 'Password123',
    fullName: 'Alice Creator',
  });
  expect(aliceSignup.status).toBe(201);
  aliceToken = aliceSignup.body.token;
  aliceId = aliceSignup.body.user.id;

  const bobSignup = await request(app).post('/api/auth/signup').send({
    email: `creator-audit-bob-${Date.now()}@example.test`,
    password: 'Password123',
    fullName: 'Bob Peer',
  });
  expect(bobSignup.status).toBe(201);
  bobToken = bobSignup.body.token;
}, 60_000);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Creator Studio source ingestion, extraction, deduplication & oversized guards', () => {
  it('extracts real PDF uploads without storing multi-MB base64 blobs in originalContent, and deduplicates repeat uploads', async () => {
    const pdfDataUrl = buildPdfDataUrl(
      'Fourier transforms decompose square-integrable signals into orthogonal complex exponentials and preserve Parseval energy.'
    );
    const quotaBefore = await request(app).get('/api/creator/quota').set(authHeader(aliceToken));

    const first = await request(app)
      .post('/api/creator/sources')
      .set(authHeader(aliceToken))
      .send({
        title: 'Fourier Analysis Handout',
        sourceType: 'pdf',
        fileName: 'fourier.pdf',
        fileSize: 1200,
        fileBase64: pdfDataUrl,
      });
    expect(first.status).toBe(201);
    expect(first.body.source.extractedText).toContain('Fourier transforms');
    expect(first.body.source.originalContent).not.toContain('data:application/pdf;base64');

    const duplicate = await request(app)
      .post('/api/creator/sources')
      .set(authHeader(aliceToken))
      .send({
        title: 'Fourier Analysis Handout',
        sourceType: 'pdf',
        fileName: 'fourier.pdf',
        fileSize: 1200,
        fileBase64: pdfDataUrl,
      });
    expect(duplicate.status).toBe(200);
    expect(duplicate.body.deduplicated).toBe(true);
    expect(duplicate.body.source.id).toBe(first.body.source.id);

    const quotaAfter = await request(app).get('/api/creator/quota').set(authHeader(aliceToken));
    // First upload consumed 1 source quota; deduplicated repeat refunded its reservation
    expect(quotaAfter.body.quotas.sources.used).toBe(quotaBefore.body.quotas.sources.used + 1);
  });

  it('rejects oversized PDF and text sources with 413 FILE_TOO_LARGE without charging quota', async () => {
    const quotaBefore = await request(app).get('/api/creator/quota').set(authHeader(aliceToken));

    const oversizedPdfMeta = await request(app)
      .post('/api/creator/sources')
      .set(authHeader(aliceToken))
      .send({
        sourceType: 'pdf',
        fileName: 'huge.pdf',
        fileSize: 30 * 1024 * 1024,
        fileBase64: 'data:application/pdf;base64,JVBERi0xLjQK',
      });
    expect(oversizedPdfMeta.status).toBe(413);
    expect(oversizedPdfMeta.body.code).toBe('FILE_TOO_LARGE');

    const oversizedText = await request(app)
      .post('/api/creator/sources')
      .set(authHeader(aliceToken))
      .send({
        sourceType: 'text',
        title: 'Oversized Notes',
        content: 'a'.repeat(2 * 1024 * 1024 + 64),
      });
    expect(oversizedText.status).toBe(413);
    expect(oversizedText.body.code).toBe('FILE_TOO_LARGE');

    const quotaAfter = await request(app).get('/api/creator/quota').set(authHeader(aliceToken));
    expect(quotaAfter.body.quotas.sources.used).toBe(quotaBefore.body.quotas.sources.used);
  });

  it('rejects non-PDF bytes cleanly with 415 UNSUPPORTED_FILE_TYPE and refunds source quota', async () => {
    const quotaBefore = await request(app).get('/api/creator/quota').set(authHeader(aliceToken));
    const badPdf = await request(app)
      .post('/api/creator/sources')
      .set(authHeader(aliceToken))
      .send({
        sourceType: 'pdf',
        fileName: 'corrupt.pdf',
        fileBase64: `data:application/pdf;base64,${Buffer.from('not-a-real-pdf-header-at-all').toString('base64')}`,
      });
    expect(badPdf.status).toBe(415);
    expect(badPdf.body.code).toBe('UNSUPPORTED_FILE_TYPE');

    const quotaAfter = await request(app).get('/api/creator/quota').set(authHeader(aliceToken));
    expect(quotaAfter.body.quotas.sources.used).toBe(quotaBefore.body.quotas.sources.used);
  });

  it('ingests URL sources, decodes HTML entities in extracted title, and deduplicates canonical URLs', async () => {
    vi.spyOn(docExtraction, 'extractUrlText').mockResolvedValue({
      text: 'Noether theorem links every differentiable symmetry of the action of a physical system to a conservation law.',
      title: 'Noether’s Theorem & Conservation Laws',
      finalUrl: 'https://physics.example.edu/articles/noether-theorem',
      truncated: false,
    });

    const first = await request(app)
      .post('/api/creator/sources')
      .set(authHeader(aliceToken))
      .send({
        sourceType: 'url',
        url: 'https://physics.example.edu/articles/noether-theorem#section-1',
      });
    expect(first.status).toBe(201);
    expect(first.body.source.title).toBe('Noether’s Theorem & Conservation Laws');

    const second = await request(app)
      .post('/api/creator/sources')
      .set(authHeader(aliceToken))
      .send({
        sourceType: 'url',
        url: 'https://PHYSICS.example.edu:443/articles/noether-theorem',
      });
    expect(second.status).toBe(200);
    expect(second.body.deduplicated).toBe(true);
    expect(second.body.source.id).toBe(first.body.source.id);
  });
});

describe('Creator Studio multi-source synthesis, all artifact types, malformed AI handling & idempotency', () => {
  it('combines multiple saved sources with proportional budgets and records sourceIds on the private resource', async () => {
    const s1 = await request(app).post('/api/creator/sources').set(authHeader(aliceToken)).send({
      title: 'Thermodynamics First Law',
      sourceType: 'text',
      content: 'Internal energy change equals heat added minus work done by the system: dU = delta Q - delta W.',
    });
    const s2 = await request(app).post('/api/creator/sources').set(authHeader(aliceToken)).send({
      title: 'Entropy & Second Law',
      sourceType: 'text',
      content: 'For any reversible process dS = delta Q_rev / T, and total entropy of an isolated system never decreases.',
    });
    expect(s1.status).toBe(201);
    expect(s2.status).toBe(201);

    let capturedPrompt = '';
    let capturedScope: any;
    vi.spyOn(AiGateway, 'generateText').mockImplementationOnce(async (opts: any) => {
      capturedPrompt = opts.prompt;
      capturedScope = opts.cacheScope;
      return {
        text: '```json\n' + JSON.stringify({
          title: 'Laws of Thermodynamics Summary',
          summary: {
            executiveSummary: 'Synthesizes energy conservation (First Law) with entropy non-decrease (Second Law).',
            theoremsAndPrinciples: [
              { name: 'First Law', statement: 'Energy is conserved across heat and work interactions.', formula: '$dU = \\delta Q - \\delta W$' },
              { name: 'Clausius Inequality', statement: 'Entropy increases in irreversible isolated transitions.', formula: '$\\Delta S \\ge 0$' },
            ],
            misconceptions: [
              { misconception: 'Entropy never decreases anywhere.', correction: 'Local entropy can decrease when compensated by greater reservoir entropy increase.' },
            ],
            actionableTakeaways: ['Track sign conventions for work.', 'Check reversibility before applying dS = dQ/T.'],
          },
        }) + '\n```',
        model: 'gemini-2.5-flash',
        provider: 'google-genai',
        cacheHit: false,
        inputTokens: 120,
        outputTokens: 200,
        creditsCharged: 1,
        creditsRemaining: 99,
      } as any;
    });

    const gen = await request(app)
      .post('/api/creator/generate')
      .set(authHeader(aliceToken))
      .send({
        sourceIds: [s1.body.source.id, s2.body.source.id],
        resourceType: 'summary',
        subjectId: 'physics',
        difficulty: 'medium_hard',
        options: { depthLevel: 'rigorous', includeFormulas: true },
      });

    expect(gen.status).toBe(201);
    expect(capturedPrompt).toContain('[Source 1 of 2: Thermodynamics First Law]');
    expect(capturedPrompt).toContain('[Source 2 of 2: Entropy & Second Law]');
    expect(capturedScope?.isPrivate).toBe(true);
    expect(gen.body.resource.isPublic).toBe(false);
    expect(gen.body.resource.sourceIds).toEqual([s1.body.source.id, s2.body.source.id]);
    expect(gen.body.resource.content.summary.theoremsAndPrinciples).toHaveLength(2);
  });

  it('generates and exports valid notes, slides, quiz, flashcards, worksheet, mindmap, and key_concepts artifacts', async () => {
    const payloads: Array<{ type: any; aiJson: any; expectedMdSnippet: string }> = [
      {
        type: 'notes',
        aiJson: {
          title: 'Eigenvalues & Diagonalization Notes',
          notes: {
            title: 'Eigenvalues & Diagonalization Notes',
            overview: 'Spectral properties of linear operators.',
            sections: [
              { heading: 'Characteristic Polynomial', markdownContent: 'Solve det(A - lambda I) = 0.', formulas: ['$\\det(A - \\lambda I) = 0$'] },
            ],
            keyDerivations: [{ name: 'Similarity Invariance of Trace', steps: ['tr(P^-1 A P) = tr(A P P^-1)', 'Equals tr(A)'] }],
          },
        },
        expectedMdSnippet: '## 1. Characteristic Polynomial',
      },
      {
        type: 'slides',
        aiJson: {
          title: 'Binary Search Trees Deck',
          slides: [
            { slideNumber: 1, title: 'BST Invariant', subtitle: 'Symmetric Ordering', bullets: ['Left subtree keys < node key', 'Right subtree keys > node key'], speakerNotes: 'Highlight O(h) lookup.', calloutFormula: '$O(\\log n)$' },
          ],
        },
        expectedMdSnippet: '### Slide 1: BST Invariant',
      },
      {
        type: 'quiz',
        aiJson: {
          title: 'Kinematics Diagnostic Quiz',
          quiz: [
            {
              id: 'q1',
              question: 'What is the vertical acceleration of an ideal projectile near Earth?',
              options: ['9.8 m/s^2 downward', '0 m/s^2', '9.8 m/s^2 upward', 'Proportional to horizontal speed'],
              correctIndex: 0,
              explanation: 'Gravity acts uniformly downward independent of horizontal velocity.',
              bloomLevel: 'Apply',
              difficulty: 'easy_medium',
              hints: ['Decompose horizontal and vertical motion.'],
            },
          ],
        },
        expectedMdSnippet: '### Question 1: What is the vertical acceleration',
      },
      {
        type: 'flashcards',
        aiJson: {
          title: 'Acid-Base Equilibrium Cards',
          flashcards: [
            { id: 'fc1', front: 'Define pKa.', back: 'Negative base-10 logarithm of the acid dissociation constant Ka.', formula: '$\\mathrm{p}K_a = -\\log_{10} K_a$' },
          ],
        },
        expectedMdSnippet: '### Card 1: Define pKa.',
      },
      {
        type: 'worksheet',
        aiJson: {
          title: 'Bayes Theorem Practice Sheet',
          worksheet: {
            title: 'Bayes Theorem Practice Sheet',
            instructions: 'Show conditional probability steps clearly.',
            difficulty: 'medium',
            problems: [
              {
                id: 'p1',
                problemNumber: 1,
                problemStatement: 'Compute P(A|B) given P(B|A)=0.8, P(A)=0.1, P(B)=0.2.',
                hints: ['Apply Bayes rule directly.'],
                solutionSteps: ['P(A|B) = P(B|A)P(A)/P(B)', '0.8 * 0.1 / 0.2 = 0.4'],
                finalAnswer: '0.4',
                rubricScore: 10,
              },
            ],
          },
        },
        expectedMdSnippet: '**Final Answer**: 0.4',
      },
      {
        type: 'mindmap',
        aiJson: {
          title: 'Cellular Respiration Map',
          mindmap: {
            rootTopic: 'Cellular Respiration',
            nodes: [
              { id: 'n0', parentId: null, label: 'Cellular Respiration', description: 'ATP synthesis pathway', category: 'Core' },
              { id: 'n1', parentId: 'n0', label: 'Glycolysis', description: 'Cytosolic glucose splitting', category: 'Stage 1' },
            ],
          },
        },
        expectedMdSnippet: '## Mind Map: Cellular Respiration',
      },
      {
        type: 'key_concepts',
        aiJson: {
          title: 'Electromagnetism Invariants',
          keyConcepts: [
            {
              concept: 'Gauss Law',
              definition: 'Electric flux through a closed surface equals enclosed charge over permittivity.',
              invariant: 'Total flux depends only on enclosed net charge.',
              formula: '$\\oint \\mathbf{E}\\cdot d\\mathbf{A} = Q_{\\text{enc}}/\\varepsilon_0$',
              example: 'Spherical shell field.',
            },
          ],
        },
        expectedMdSnippet: '### 1. Gauss Law',
      },
    ];

    for (const item of payloads) {
      const gam = Database.getGamification(aliceId);
      if (gam) gam.dailyArtifactsCreatedToday = 0;
      vi.spyOn(AiGateway, 'generateText').mockResolvedValueOnce({
        text: JSON.stringify(item.aiJson),
        model: 'gemini-2.5-flash',
        provider: 'google-genai',
        cacheHit: false,
        inputTokens: 80,
        outputTokens: 160,
        creditsCharged: 1,
        creditsRemaining: 90,
      } as any);

      const created = await request(app)
        .post('/api/creator/generate')
        .set(authHeader(aliceToken))
        .send({
          sourceText: `Detailed STEM reference material for ${item.type} generation verification.`,
          resourceType: item.type,
          subjectId: 'data_science',
          difficulty: 'medium',
        });

      expect(created.status, `Failed for ${item.type}: ${JSON.stringify(created.body)}`).toBe(201);
      const resourceId = created.body.resource.id;

      const mdExport = await request(app)
        .post(`/api/creator/resources/${resourceId}/export`)
        .set(authHeader(aliceToken))
        .send({ format: 'markdown' });
      expect(mdExport.status).toBe(200);
      expect(mdExport.body.content).toContain(item.expectedMdSnippet);

      const txtExport = await request(app)
        .post(`/api/creator/resources/${resourceId}/export`)
        .set(authHeader(aliceToken))
        .send({ format: 'text' });
      expect(txtExport.status).toBe(200);
      expect(txtExport.body.filename).toMatch(/\.txt$/);
      expect(txtExport.body.content.length).toBeGreaterThan(30);
    }
  });

  it('prevents duplicate resources on concurrent or idempotent retries', async () => {
    const gam = Database.getGamification(aliceId);
    if (gam) gam.dailyArtifactsCreatedToday = 0;
    let callCount = 0;
    vi.spyOn(AiGateway, 'generateText').mockImplementation(async () => {
      callCount += 1;
      await new Promise((r) => setTimeout(r, 40));
      return {
        text: JSON.stringify({
          title: 'Idempotent Linear Algebra Deck',
          flashcards: [{ id: 'fc-1', front: 'Rank-Nullity theorem?', back: 'rank(A) + nullity(A) = n' }],
        }),
        model: 'gemini-2.5-flash',
        provider: 'google-genai',
        cacheHit: false,
        inputTokens: 50,
        outputTokens: 80,
        creditsCharged: 1,
        creditsRemaining: 95,
      } as any;
    });

    const idemKey = `idem-test-${Date.now()}`;
    const payload = {
      sourceText: 'Let T: V -> W be a linear transformation on finite-dimensional vector spaces.',
      resourceType: 'flashcards',
      subjectId: 'math',
      difficulty: 'medium',
      idempotencyKey: idemKey,
    };

    const [r1, r2] = await Promise.all([
      request(app).post('/api/creator/generate').set(authHeader(aliceToken)).send(payload),
      request(app).post('/api/creator/generate').set(authHeader(aliceToken)).send(payload),
    ]);

    expect([r1.status, r2.status].sort()).toEqual([200, 201]);
    expect(r1.body.resource.id).toBe(r2.body.resource.id);
    expect(callCount).toBe(1);

    // Subsequent replay with same idempotencyKey returns the existing resource without re-running AI
    const replay = await request(app).post('/api/creator/generate').set(authHeader(aliceToken)).send(payload);
    expect(replay.status).toBe(200);
    expect(replay.body.deduplicated).toBe(true);
    expect(replay.body.resource.id).toBe(r1.body.resource.id);
    expect(callCount).toBe(1);
  });

  it('rejects malformed AI outputs, rolls back auto-created inline sources, and refunds artifact quota', async () => {
    const gam = Database.getGamification(aliceId);
    if (gam) gam.dailyArtifactsCreatedToday = 0;
    const sourcesBefore = await request(app).get('/api/creator/sources').set(authHeader(aliceToken));
    const quotaBefore = await request(app).get('/api/creator/quota').set(authHeader(aliceToken));

    vi.spyOn(AiGateway, 'generateText').mockResolvedValueOnce({
      text: JSON.stringify({
        title: 'Broken Quiz',
        quiz: [
          {
            question: 'What is 2 + 2?',
            options: ['4', '4', '5', '6'], // duplicate option must be rejected
            correctIndex: 0,
            explanation: 'Basic addition.',
          },
        ],
      }),
      model: 'gemini-2.5-flash',
      provider: 'google-genai',
      cacheHit: false,
      inputTokens: 30,
      outputTokens: 40,
      creditsCharged: 0,
      creditsRemaining: 100,
    } as any);

    const res = await request(app)
      .post('/api/creator/generate')
      .set(authHeader(aliceToken))
      .send({
        sourceText: `Unique transient text that should roll back on failure ${Date.now()}`,
        resourceType: 'quiz',
        subjectId: 'math',
      });

    expect(res.status).toBe(503);
    expect(res.body.code).toBe('AI_PARSE_ERROR');

    const sourcesAfter = await request(app).get('/api/creator/sources').set(authHeader(aliceToken));
    const quotaAfter = await request(app).get('/api/creator/quota').set(authHeader(aliceToken));
    expect(sourcesAfter.body.sources.length).toBe(sourcesBefore.body.sources.length);
    expect(quotaAfter.body.quotas.artifacts.used).toBe(quotaBefore.body.quotas.artifacts.used);
  });

  it('repairs fenced JSON with trailing commas and breaks cyclic mindmap graphs safely', () => {
    const parsed = extractJsonFromAiText(
      'Here is your artifact:\n```json\n{"mindmap":{"rootTopic":"Graph Theory","nodes":[{"id":"a","parentId":"b","label":"Node A",},{"id":"b","parentId":"a","label":"Node B",},],}}\n```'
    );
    const validated = sanitizeAndValidateOutput('mindmap', parsed);
    expect(validated.mindmap?.nodes).toHaveLength(2);
    // Cycle must be broken so at least one node has parentId === null
    expect(validated.mindmap?.nodes.some((n) => n.parentId === null)).toBe(true);

    expect(() => sanitizeAndValidateOutput('slides', { slides: [] })).toThrow(AiUnavailableError);
    expect(() => sanitizeAndValidateOutput('quiz', { quiz: [{ question: 'Q', options: ['A', 'B', 'C', 'D'], correctIndex: 9, explanation: 'E' }] })).toThrow(AiUnavailableError);
  });
});

describe('Creator Studio editing, version history, restoration & resource privacy', () => {
  it('enforces cross-user privacy across read, edit, version history, restore, export, and delete', async () => {
    const resource = Database.createResource(aliceId, {
      title: 'Alice Private Quantum Notes',
      resourceType: 'summary',
      subjectId: 'physics',
      difficulty: 'hard',
      content: {
        summary: {
          executiveSummary: 'Wavefunction evolution obeys the Schrodinger equation.',
          theoremsAndPrinciples: [],
          misconceptions: [],
          actionableTakeaways: ['Normalize psi before computing expectation values.'],
        },
      },
    });
    expect(resource.isPublic).toBe(false);

    // Bob cannot view, list, edit, view versions, restore, export, or delete Alice's resource
    expect((await request(app).get(`/api/creator/resources/${resource.id}`).set(authHeader(bobToken))).status).toBe(404);
    expect((await request(app).get(`/api/creator/resources/${resource.id}/versions`).set(authHeader(bobToken))).status).toBe(404);
    expect((await request(app).put(`/api/creator/resources/${resource.id}`).set(authHeader(bobToken)).send({ title: 'Hijacked' })).status).toBe(404);
    expect((await request(app).post(`/api/creator/resources/${resource.id}/versions/1/restore`).set(authHeader(bobToken))).status).toBe(404);
    expect((await request(app).post(`/api/creator/resources/${resource.id}/export`).set(authHeader(bobToken)).send({ format: 'json' })).status).toBe(404);
    expect((await request(app).delete(`/api/creator/resources/${resource.id}`).set(authHeader(bobToken))).status).toBe(404);

    const bobList = await request(app).get('/api/creator/resources').set(authHeader(bobToken));
    expect(bobList.body.resources.some((r: any) => r.id === resource.id)).toBe(false);

    // Alice edits content + toggles privacy, receives updated version list, then restores v1
    const editRes = await request(app)
      .put(`/api/creator/resources/${resource.id}`)
      .set(authHeader(aliceToken))
      .send({
        title: 'Alice Quantum Notes v2',
        isPublic: true,
        content: {
          summary: {
            executiveSummary: 'Updated Born rule and unitary time evolution.',
            theoremsAndPrinciples: [],
            misconceptions: [],
            actionableTakeaways: ['Verify hermiticity of observables.'],
          },
        },
        changelog: 'Expanded Born rule discussion',
      });
    expect(editRes.status).toBe(200);
    expect(editRes.body.resource.version).toBe(2);
    expect(editRes.body.resource.isPublic).toBe(true);
    expect(editRes.body.versions).toHaveLength(2);

    // Reject malformed schema edits on typed resources without corrupting version history
    const invalidEdit = await request(app)
      .put(`/api/creator/resources/${resource.id}`)
      .set(authHeader(aliceToken))
      .send({
        content: { summary: { executiveSummary: '   ' } },
      });
    expect(invalidEdit.status).toBe(400);
    expect(invalidEdit.body.code).toBe('INVALID_RESOURCE_CONTENT');

    const restoreRes = await request(app)
      .post(`/api/creator/resources/${resource.id}/versions/1/restore`)
      .set(authHeader(aliceToken));
    expect(restoreRes.status).toBe(200);
    expect(restoreRes.body.resource.version).toBe(3);
    expect(restoreRes.body.resource.content.summary.executiveSummary).toBe(
      'Wavefunction evolution obeys the Schrodinger equation.'
    );
    expect(restoreRes.body.versions.map((v: any) => v.versionNumber)).toEqual([3, 2, 1]);
  });
});
