import { Router, Request, Response } from 'express';
import { Database } from '../db';
import { AuthenticatedRequest, optionalAuth, requireAuth } from '../middleware/authMiddleware';
import aiRateLimiter from '../middleware/aiRateLimit';
import {
  createMemoryRecord,
  fetchLiveWeather,
  getAmiCapabilities,
  runAmiBrief,
  runAmiChat,
  runAmiResearch,
  runAmiSimulation,
  runAmiTranscribe,
  runAmiVisionFile,
  runAmiWorkflowPlan,
  summarizeAmiMemories,
} from '../services/amiService';

const router = Router();

router.get('/models/verify', optionalAuth, (_req: Request, res: Response) => {
  res.json({
    success: true,
    capabilities: getAmiCapabilities(),
  });
});

router.get('/weather', optionalAuth, async (req: Request, res: Response) => {
  try {
    const city = typeof req.query.city === 'string' ? req.query.city.trim().slice(0, 80) : undefined;
    const latRaw = typeof req.query.lat === 'string' ? Number(req.query.lat) : undefined;
    const lonRaw = typeof req.query.lon === 'string' ? Number(req.query.lon) : undefined;
    const weather = await fetchLiveWeather({
      city,
      lat: latRaw !== undefined && Number.isFinite(latRaw) ? latRaw : undefined,
      lon: lonRaw !== undefined && Number.isFinite(lonRaw) ? lonRaw : undefined,
    });
    res.json({ success: true, weather });
  } catch (err: any) {
    res.status(400).json({
      success: false,
      error: err?.message || 'Unable to load weather forecast.',
    });
  }
});

router.post('/chat', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const result = await runAmiChat({
      userId,
      prompt: req.body?.prompt,
      agentMode: req.body?.agentMode,
      modelMode: req.body?.modelMode,
      history: req.body?.history,
      focusUrls: req.body?.focusUrls,
      attachment: req.body?.attachment,
    });
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({
      success: false,
      error: err?.message || 'Failed to generate AMI agent response.',
    });
  }
});

router.post('/research', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const report = await runAmiResearch({
      userId,
      query: req.body?.query,
      mode: req.body?.mode || 'deep',
      focusUrls: req.body?.focusUrls,
      saveReport: req.body?.saveReport,
    });
    res.json({ success: true, report });
  } catch (err: any) {
    res.status(400).json({
      success: false,
      error: err?.message || 'Research synthesis failed.',
    });
  }
});

router.get('/research', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const reports = Database.listAmiResearch(req.userId!);
  res.json({ success: true, reports });
});

router.delete('/research/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const deleted = Database.deleteAmiResearch(req.userId!, req.params.id);
  if (!deleted) {
    res.status(404).json({ success: false, error: 'Research report not found.' });
    return;
  }
  res.json({ success: true });
});

router.post('/vision-file', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const result = await runAmiVisionFile({
      userId,
      mode: req.body?.mode || 'general',
      prompt: req.body?.prompt,
      attachment: req.body?.attachment,
    });
    res.json({ success: true, result });
  } catch (err: any) {
    res.status(400).json({
      success: false,
      error: err?.message || 'Multimodal analysis failed.',
    });
  }
});

router.post('/transcribe', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await runAmiTranscribe({
      audioBase64: req.body?.audioBase64,
      mimeType: req.body?.mimeType,
      promptHint: req.body?.promptHint,
    });
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({
      success: false,
      error: err?.message || 'Audio transcription failed.',
    });
  }
});

router.post('/simulate', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const result = await runAmiSimulation({
      userId,
      scenario: req.body?.scenario,
      domain: req.body?.domain || 'academic',
      horizon: req.body?.horizon || '3 months',
      variables: req.body?.variables,
      context: req.body?.context,
    });
    res.json({ success: true, result });
  } catch (err: any) {
    res.status(400).json({
      success: false,
      error: err?.message || 'Scenario simulation failed.',
    });
  }
});

router.post('/workflow/plan', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const workflow = await runAmiWorkflowPlan({
      userId,
      goal: req.body?.goal,
    });
    res.json({ success: true, workflow });
  } catch (err: any) {
    res.status(400).json({
      success: false,
      error: err?.message || 'Workflow planning failed.',
    });
  }
});

router.get('/workflows', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const workflows = Database.listAmiWorkflows(req.userId!);
  res.json({ success: true, workflows });
});

router.put('/workflows/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const userId = req.userId!;
  const existing = Database.listAmiWorkflows(userId).find((w) => w.id === req.params.id);
  if (!existing) {
    res.status(404).json({ success: false, error: 'Workflow not found.' });
    return;
  }
  const updated = Database.saveAmiWorkflow({
    ...existing,
    steps: Array.isArray(req.body?.steps) ? req.body.steps : existing.steps,
    updatedAt: new Date().toISOString(),
  });
  res.json({ success: true, workflow: updated });
});

router.delete('/workflows/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const deleted = Database.deleteAmiWorkflow(req.userId!, req.params.id);
  if (!deleted) {
    res.status(404).json({ success: false, error: 'Workflow not found.' });
    return;
  }
  res.json({ success: true });
});

router.post('/brief', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const brief = await runAmiBrief({
      userId: req.userId!,
      mode: req.body?.mode === 'meeting_prep' ? 'meeting_prep' : 'daily_plan',
      topic: req.body?.topic,
    });
    res.json({ success: true, brief });
  } catch (err: any) {
    res.status(400).json({
      success: false,
      error: err?.message || 'Brief generation failed.',
    });
  }
});

router.get('/memory', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const memories = Database.listAmiMemories(req.userId!);
  res.json({ success: true, memories });
});

router.post('/memory', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const memory = createMemoryRecord(req.userId!, {
      title: req.body?.title,
      content: req.body?.content,
      category: req.body?.category,
      importance: req.body?.importance,
    });
    res.status(201).json({ success: true, memory });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to save memory.' });
  }
});

router.put('/memory/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const memory = createMemoryRecord(req.userId!, {
      id: req.params.id,
      title: req.body?.title,
      content: req.body?.content,
      category: req.body?.category,
      importance: req.body?.importance,
    });
    res.json({ success: true, memory });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to update memory.' });
  }
});

router.delete('/memory/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const deleted = Database.deleteAmiMemory(req.userId!, req.params.id);
  if (!deleted) {
    res.status(404).json({ success: false, error: 'Memory entry not found.' });
    return;
  }
  res.json({ success: true });
});

router.post('/memory/summarize', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await summarizeAmiMemories(req.userId!);
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to summarize memory vault.' });
  }
});

export default router;
