import { Router, Response } from 'express';
import { Database } from '../db';
import { requireAuth, getEffectiveRole, AuthenticatedRequest } from '../middleware/authMiddleware';

const router = Router();

// GET /api/user/profile
router.get('/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const profile = Database.getProfile(userId);
    const gamification = Database.getGamification(userId);

    if (!profile) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }

    res.json({ profile: { ...profile, role: getEffectiveRole(req) }, gamification });
  } catch (err: any) {
    console.error('Failed to fetch profile.', err);
    res.status(500).json({ error: 'Failed to fetch profile.' });
  }
});

// PUT /api/user/profile
router.put('/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const {
      fullName,
      displayName,
      avatarUrl,
      educationLevel,
      targetExam,
      targetScore,
      examDate,
      subjects,
      learningGoals,
      preferredStudyTimeMinutes,
      timezone,
      bio,
      institution,
    } = req.body;

    const updated = Database.updateProfile(userId, {
      fullName,
      displayName,
      avatarUrl,
      educationLevel,
      targetExam,
      targetScore,
      examDate,
      subjects,
      learningGoals,
      preferredStudyTimeMinutes,
      timezone,
      bio,
      institution,
    });

    res.json({
      success: true,
      profile: { ...updated, role: getEffectiveRole(req) },
    });
  } catch (err: any) {
    // Preserve deliberate 4xx semantics from Database.updateProfile (e.g.
    // INVALID_TIMEZONE -> 400, TIMEZONE_CHANGE_COOLDOWN -> 429) without
    // leaking internal error details for unexpected failures.
    const status = Number.isInteger(err?.statusCode) && err.statusCode >= 400 && err.statusCode < 500
      ? err.statusCode
      : 400;
    res.status(status).json({
      error: err.message || 'Failed to update profile.',
      ...(err?.code ? { code: err.code } : {}),
    });
  }
});

// GET /api/user/settings
router.get('/settings', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const settings = Database.getSettings(userId);
    if (!settings) {
      res.status(404).json({ error: 'Settings not found.' });
      return;
    }
    res.json({ settings });
  } catch (err: any) {
    console.error('Failed to fetch settings.', err);
    res.status(500).json({ error: 'Failed to fetch settings.' });
  }
});

// PUT /api/user/settings
router.put('/settings', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const updated = Database.updateSettings(userId, req.body);
    res.json({ success: true, settings: updated });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to update settings.' });
  }
});

// POST /api/user/avatar
router.post('/avatar', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const { imageData, avatarUrl } = req.body || {};

    let finalUrl = avatarUrl;

    if (imageData !== undefined && imageData !== null && imageData !== '') {
      if (typeof imageData !== 'string') {
        res.status(400).json({ error: 'imageData must be a base64 image data URI string.' });
        return;
      }
      // Validate Data URI format: data:image/(png|jpeg|webp);base64,...
      const match = imageData.match(/^data:(image\/(png|jpeg|jpg|webp));base64,(.+)$/);
      if (!match) {
        res.status(400).json({
          error: 'Invalid file format. Please upload a PNG, JPEG, or WebP image.',
        });
        return;
      }

      const base64Data = match[3];

      // Validate file size (Max 2MB = ~2.7MB base64 string length)
      const bufferLength = Buffer.byteLength(base64Data, 'base64');
      const MAX_SIZE_BYTES = 2 * 1024 * 1024; // 2MB

      if (bufferLength > MAX_SIZE_BYTES) {
        res.status(400).json({
          error: `File size exceeds the 2MB limit (Uploaded size: ${(bufferLength / (1024 * 1024)).toFixed(2)}MB).`,
        });
        return;
      }

      finalUrl = imageData; // Persist validated base64 data URI
    } else if (!finalUrl || typeof finalUrl !== 'string' || !finalUrl.trim()) {
      res.status(400).json({ error: 'Please provide valid image data or URL.' });
      return;
    } else {
      const trimmed = finalUrl.trim();
      const isDataImage = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed);
      const isSafeRelative = trimmed.startsWith('/') && !trimmed.startsWith('//');
      let isSafeHttps = false;
      if (!isDataImage && !isSafeRelative) {
        try {
          const parsed = new URL(trimmed);
          isSafeHttps = parsed.protocol === 'https:' || parsed.protocol === 'http:';
        } catch {
          isSafeHttps = false;
        }
      }
      if (!isDataImage && !isSafeRelative && !isSafeHttps) {
        res.status(400).json({ error: 'Invalid avatar URL or image format.' });
        return;
      }
      finalUrl = trimmed;
    }

    const updated = Database.updateProfile(userId, { avatarUrl: finalUrl });

    res.json({
      success: true,
      avatarUrl: updated.avatarUrl,
      profile: { ...updated, role: getEffectiveRole(req) },
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to upload profile image.' });
  }
});

// GET /api/user/stats
router.get('/stats', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const statistics = Database.getUserStatistics(userId);
    res.json({ statistics });
  } catch (err: any) {
    console.error('Failed to calculate user statistics.', err);
    res.status(500).json({ error: 'Failed to calculate user statistics.' });
  }
});

// GET /api/user/mistakes
router.get('/mistakes', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const { subject } = req.query;
    const mistakes = Database.getMistakes(userId, subject as string);
    res.json({ mistakes });
  } catch (err: any) {
    console.error('Failed to fetch mistake notebook.', err);
    res.status(500).json({ error: 'Failed to fetch mistake notebook.' });
  }
});

// GET /api/user/xp-history
router.get('/xp-history', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const transactions = Database.getUserXpTransactions(userId);
    res.json({ transactions });
  } catch (err: any) {
    console.error('Failed to fetch XP transactions.', err);
    res.status(500).json({ error: 'Failed to fetch XP transactions.' });
  }
});

// ==================== SAVED NOTES (PER-USER PRIVATE) ====================

router.get('/notes', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const notes = Database.listSavedNotes(req.userId!);
    res.json({ notes });
  } catch (err: any) {
    console.error('Failed to fetch saved notes.', err);
    res.status(500).json({ error: 'Failed to fetch saved notes.' });
  }
});

router.post('/notes', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    if (typeof req.body?.title !== 'string' || typeof req.body?.markdownNotes !== 'string') {
      res.status(400).json({ error: 'Note title and content must be strings.' });
      return;
    }
    const title = req.body.title.trim();
    const markdownNotes = req.body.markdownNotes.trim();
    const summary = typeof req.body?.summary === 'string' ? req.body.summary.trim() : '';
    const subjectId = typeof req.body?.subjectId === 'string' ? req.body.subjectId.trim() || 'math' : 'math';
    const topicId = typeof req.body?.topicId === 'string' && req.body.topicId.trim() ? req.body.topicId.trim() : undefined;
    const rawDiff = String(req.body?.difficulty || 'intermediate').toLowerCase();
    const difficulty = rawDiff === 'beginner' || rawDiff === 'advanced' ? rawDiff : 'intermediate';
    const rawSource = String(req.body?.sourceType || 'manual');
    const sourceType = ['ai_notes_maker', 'ai_teacher', 'ai_doubt_solver', 'manual'].includes(rawSource)
      ? (rawSource as any)
      : 'manual';
    const keyTerms = Array.isArray(req.body?.keyTerms)
      ? req.body.keyTerms.map((t: unknown) => String(t).trim()).filter(Boolean).slice(0, 12)
      : [];

    if (!title || !markdownNotes) {
      res.status(400).json({ error: 'Note title and content are required.' });
      return;
    }
    if (markdownNotes.length > 25000) {
      res.status(400).json({ error: 'Note content exceeds maximum length.' });
      return;
    }

    const now = new Date().toISOString();
    const note = Database.saveNote({
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      userId,
      title: title.slice(0, 180),
      subjectId,
      topicId,
      difficulty,
      summary: summary.slice(0, 500) || markdownNotes.slice(0, 180),
      markdownNotes,
      keyTerms,
      sourceType,
      createdAt: now,
      updatedAt: now,
    });

    res.status(201).json({ success: true, note });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to save note.' });
  }
});

router.delete('/notes/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const deleted = Database.deleteNote(req.userId!, req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Note not found or access denied.' });
      return;
    }
    res.json({ success: true });
  } catch (err: any) {
    console.error('Failed to delete note.', err);
    res.status(500).json({ error: 'Failed to delete note.' });
  }
});

// ==================== SAVED FLASHCARDS (PER-USER PRIVATE + SM-2) ====================

router.get('/flashcards', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const flashcards = Database.listSavedFlashcards(req.userId!);
    res.json({ flashcards });
  } catch (err: any) {
    console.error('Failed to fetch saved flashcards.', err);
    res.status(500).json({ error: 'Failed to fetch saved flashcards.' });
  }
});

router.post('/flashcards', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    if (typeof req.body?.front !== 'string' || typeof req.body?.back !== 'string') {
      res.status(400).json({ error: 'Flashcard front and back must be strings.' });
      return;
    }
    const front = req.body.front.trim();
    const back = req.body.back.trim();
    const subjectId = typeof req.body?.subjectId === 'string' ? req.body.subjectId.trim() || 'math' : 'math';
    const topicTitle = typeof req.body?.topicTitle === 'string' && req.body.topicTitle.trim() ? req.body.topicTitle.trim() : undefined;
    const conceptId = typeof req.body?.conceptId === 'string' && req.body.conceptId.trim() ? req.body.conceptId.trim() : undefined;
    const rawDiff = String(req.body?.difficulty || 'intermediate').toLowerCase();
    const difficulty = rawDiff === 'beginner' || rawDiff === 'advanced' ? rawDiff : 'intermediate';

    if (!front || !back) {
      res.status(400).json({ error: 'Flashcard front and back are required.' });
      return;
    }
    if (front.length > 2000 || back.length > 4000) {
      res.status(400).json({ error: 'Flashcard text exceeds maximum length.' });
      return;
    }

    const now = new Date().toISOString();
    const card = Database.saveFlashcard({
      id: `fc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      userId,
      front,
      back,
      subjectId,
      topicTitle,
      conceptId,
      difficulty,
      easeFactor: 2.5,
      intervalDays: 1,
      repetitions: 0,
      nextReviewAt: now,
      createdAt: now,
    });

    res.status(201).json({ success: true, flashcard: card });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to save flashcard.' });
  }
});

router.post('/flashcards/:id/review', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const rawQuality = req.body?.quality;
    const quality = rawQuality === undefined ? 4 : typeof rawQuality === 'number' ? rawQuality : Number.NaN;
    if (!Number.isFinite(quality) || quality < 0 || quality > 5) {
      res.status(400).json({ error: 'Quality rating must be a finite number between 0 and 5.' });
      return;
    }
    const updated = Database.reviewFlashcard(req.userId!, req.params.id, quality);
    if (!updated) {
      res.status(404).json({ error: 'Flashcard not found or access denied.' });
      return;
    }
    res.json({ success: true, flashcard: updated });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to review flashcard.' });
  }
});

router.delete('/flashcards/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const deleted = Database.deleteFlashcard(req.userId!, req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Flashcard not found or access denied.' });
      return;
    }
    res.json({ success: true });
  } catch (err: any) {
    console.error('Failed to delete flashcard.', err);
    res.status(500).json({ error: 'Failed to delete flashcard.' });
  }
});

export default router;
