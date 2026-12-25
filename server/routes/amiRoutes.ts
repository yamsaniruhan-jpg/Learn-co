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

function sendAmiError(res: Response, err: any, fallbackMessage: string) {
  const status =
    err?.statusCode === 403 || err?.statusCode === 429 || err?.statusCode === 402 || err?.statusCode === 503
      ? err.statusCode
      : 400;
  res.status(status).json({
    success: false,
    error: err?.message || fallbackMessage,
    ...(err?.code ? { code: err.code } : {}),
  });
}

router.get('/models/verify', optionalAuth, (_req: Request, res: Response) => {
  res.json({
    success: true,
    capabilities: getAmiCapabilities(),
  });
});

router.get('/weather', optionalAuth, async (req: Request, res: Response) => {
  try {
    const city = typeof req.query.city === 'string' ? req.query.city.trim().slice(0, 80) : undefined;
    const hasLat = req.query.lat !== undefined;
    const hasLon = req.query.lon !== undefined;
    let lat: number | undefined;
    let lon: number | undefined;
    if (hasLat || hasLon) {
      lat = Number(req.query.lat);
      lon = Number(req.query.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
        res.status(400).json({
          success: false,
          error: 'Latitude must be between -90 and 90, and longitude must be between -180 and 180.',
        });
        return;
      }
    }
    const weather = await fetchLiveWeather({
      city,
      lat,
      lon,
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
    sendAmiError(res, err, 'Failed to generate AMI agent response.');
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
    sendAmiError(res, err, 'Research synthesis failed.');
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
    sendAmiError(res, err, 'Multimodal analysis failed.');
  }
});

router.post('/transcribe', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await runAmiTranscribe({
      userId: req.userId!,
      audioBase64: req.body?.audioBase64,
      mimeType: req.body?.mimeType,
      promptHint: req.body?.promptHint,
    });
    res.json({ success: true, ...result });
  } catch (err: any) {
    sendAmiError(res, err, 'Audio transcription failed.');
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
    sendAmiError(res, err, 'Scenario simulation failed.');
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
    sendAmiError(res, err, 'Workflow planning failed.');
  }
});

router.get('/workflows', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const workflows = Database.listAmiWorkflows(req.userId!);
  res.json({ success: true, workflows });
});

router.put('/workflows/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const userId = req.userId!;
  if (!Array.isArray(req.body?.steps)) {
    res.status(400).json({ success: false, error: 'Workflow steps must be an array.' });
    return;
  }
  const existing = Database.listAmiWorkflows(userId).find((w) => w.id === req.params.id);
  if (!existing) {
    res.status(404).json({ success: false, error: 'Workflow not found.' });
    return;
  }
  const validActions = new Set(['research', 'note', 'task', 'focus_timer', 'simulate', 'navigate', 'open_website']);
  const validStatuses = new Set(['pending', 'running', 'completed', 'skipped']);
  const sanitizedSteps = req.body.steps.slice(0, 12).map((raw: any, idx: number) => {
    const prev = existing.steps.find((s) => s.id === raw?.id) || existing.steps[idx];
    const actionType = validActions.has(raw?.actionType) ? raw.actionType : prev?.actionType || 'task';
    const status = validStatuses.has(raw?.status) ? raw.status : prev?.status || 'pending';
    return {
      id: String(raw?.id || prev?.id || `step-${idx + 1}`).slice(0, 64),
      title: String(raw?.title || prev?.title || `Step ${idx + 1}`).trim().slice(0, 140),
      actionType,
      instruction: String(raw?.instruction ?? prev?.instruction ?? '').trim().slice(0, 600),
      requiresConfirm:
        typeof raw?.requiresConfirm === 'boolean'
          ? raw.requiresConfirm
          : Boolean(prev?.requiresConfirm || actionType === 'open_website' || actionType === 'note'),
      status,
      ...(typeof raw?.output === 'string' && raw.output.trim()
        ? { output: raw.output.trim().slice(0, 1200) }
        : {}),
      ...(prev?.payload ? { payload: prev.payload } : {}),
    };
  });
  const updated = Database.saveAmiWorkflow({
    ...existing,
    steps: sanitizedSteps,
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
    sendAmiError(res, err, 'Brief generation failed.');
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
    sendAmiError(res, err, 'Failed to save memory.');
  }
});

router.put('/memory/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const existing = Database.listAmiMemories(req.userId!).find((m) => m.id === req.params.id);
    if (!existing) {
      res.status(404).json({ success: false, error: 'Memory entry not found.' });
      return;
    }
    const memory = createMemoryRecord(req.userId!, {
      id: req.params.id,
      title: req.body?.title,
      content: req.body?.content,
      category: req.body?.category,
      importance: req.body?.importance,
    });
    res.json({ success: true, memory });
  } catch (err: any) {
    sendAmiError(res, err, 'Failed to update memory.');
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
    sendAmiError(res, err, 'Failed to summarize memory vault.');
  }
});

export default router;
