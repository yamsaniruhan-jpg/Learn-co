import { Router, Request, Response } from 'express';
import { studyRoomHub } from '../services/studyRoomHub';
import { adminDb } from '../services/firebaseAdmin';
import { rateLimit } from 'express-rate-limit';
import { resolveRoomActor } from '../services/studyRoomIdentity';

const router = Router();

// POST /api/study-rooms/actor - establish the signed guest actor cookie before
// opening a WebSocket, so REST and WS use the same server-derived identity.
router.post('/actor', async (req: Request, res: Response) => {
  const actor = await resolveRoomActor(req, res);
  res.json({
    success: true,
    actor: { peerId: actor.actorId, isAuthenticated: actor.isAuthenticated },
  });
});

// GET /api/study-rooms - list active study rooms (private details redacted unless peer is authorized)
router.get('/', async (req: Request, res: Response) => {
  const actor = await resolveRoomActor(req, res);
  res.json({
    success: true,
    rooms: studyRoomHub.listRooms(actor.actorId),
    actor: { peerId: actor.actorId, isAuthenticated: actor.isAuthenticated },
  });
});

// POST /api/study-rooms/join-private - verify roomCode + password and issue an HMAC accessTicket
router.post('/join-private', rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false }), async (req: Request, res: Response) => {
  try {
    const actor = await resolveRoomActor(req, res);
    const { roomCode, password, roomId, displayName } = req.body || {};
    const result = studyRoomHub.joinPrivateRoom({
      roomCode: String(roomCode || ''),
      password: String(password || ''),
      roomId: typeof roomId === 'string' ? roomId : undefined,
      peerId: actor.actorId,
      displayName: typeof displayName === 'string' ? displayName : undefined,
    });
    res.json({ success: true, room: result.room, accessTicket: result.accessTicket });
  } catch (err: any) {
    const status = [400, 403, 404, 409].includes(err?.statusCode) ? err.statusCode : 400;
    res.status(status).json({
      success: false,
      ...(err?.code ? { code: err.code } : {}),
      error: err?.message || 'Unable to join private room.',
    });
  }
});

// GET /api/study-rooms/:roomId - full synchronized room snapshot
router.get('/:roomId', async (req: Request, res: Response) => {
  const actor = await resolveRoomActor(req, res);
  const ticket =
    (typeof req.query.ticket === 'string' ? req.query.ticket : null) ||
    (typeof req.headers['x-room-ticket'] === 'string' ? req.headers['x-room-ticket'] : null);

  if (studyRoomHub.isPeerKicked(req.params.roomId, actor.actorId)) {
    res.status(403).json({
      success: false,
      code: 'ROOM_KICKED',
      error: 'You have been removed from this study room by the host.',
    });
    return;
  }

  if (!studyRoomHub.canActorAccessRoom(req.params.roomId, actor, ticket)) {
    const exists = studyRoomHub.getRoom(req.params.roomId);
    if (!exists) {
      res.status(404).json({ success: false, error: 'Study room not found.' });
      return;
    }
    res.status(403).json({
      success: false,
      code: 'PRIVATE_ROOM_LOCKED',
      error: 'Room code and password are required to access this private study room.',
    });
    return;
  }

  if (studyRoomHub.isRoomAtCapacity(req.params.roomId, actor.actorId)) {
    res.status(409).json({
      success: false,
      code: 'ROOM_FULL',
      error: 'This study room is currently at full participant capacity.',
    });
    return;
  }

  const room = studyRoomHub.getRoom(req.params.roomId, actor.actorId, ticket);
  if (!room) {
    res.status(404).json({ success: false, error: 'Study room not found.' });
    return;
  }
  res.json({ success: true, room });
});

// Room creation is intentionally limited because rooms are held in process memory.
const createRoomRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
});

// POST /api/study-rooms - create a new collaborative study room (public or private)
router.post('/', createRoomRateLimit, async (req: Request, res: Response) => {
  try {
    const actor = await resolveRoomActor(req, res);
    const { title, topic, color, visibility, roomCode, password, hostName, maxParticipants } = req.body || {};
    const { room, accessTicket } = studyRoomHub.createRoom(title, topic, color, {
      visibility: visibility === 'private' ? 'private' : 'public',
      roomCode,
      password,
      hostPeerId: actor.actorId,
      hostName,
      maxParticipants: maxParticipants !== undefined ? Number(maxParticipants) : undefined,
    });

    // Mirror metadata only (never plaintext passwords or hashes) to Firestore when Admin SDK is available
    if (adminDb && room.roomCode) {
      try {
        await adminDb.collection('study_rooms').doc(room.id).set({
          id: room.id,
          title: room.title,
          topic: room.topic,
          color: room.color,
          visibility: room.visibility,
          roomCode: room.roomCode,
          hostUid: actor.userId || actor.actorId,
          hostName: room.hostName,
          memberCount: room.peerCount || 1,
          createdAt: room.createdAt,
          updatedAt: room.createdAt,
        });
      } catch {
        // Non-fatal fallback; client Firestore SDK also persists when user is Firebase-authenticated
      }
    }

    res.status(201).json({
      success: true,
      room,
      accessTicket,
      actor: { peerId: actor.actorId, isAuthenticated: actor.isAuthenticated },
    });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Invalid room details.' });
  }
});

// DELETE /api/study-rooms/:roomId - delete a user-created study room (host only)
router.delete('/:roomId', async (req: Request, res: Response) => {
  const { roomId } = req.params;
  const actor = await resolveRoomActor(req, res);
  const ticket =
    (typeof req.query.ticket === 'string' ? req.query.ticket : null) ||
    (typeof req.headers['x-room-ticket'] === 'string' ? req.headers['x-room-ticket'] : null);

  const outcome = studyRoomHub.deleteRoom(roomId, actor.actorId, ticket);
  if (!outcome.deleted) {
    if (outcome.reason === 'not_found') {
      res.status(404).json({ success: false, error: 'Study room not found.' });
      return;
    }
    if (outcome.reason === 'protected') {
      res.status(403).json({ success: false, error: 'Default faculty study rooms cannot be deleted.' });
      return;
    }
    res.status(403).json({ success: false, error: 'Only the room host can delete this study room.' });
    return;
  }

  if (adminDb) {
    try {
      await adminDb.collection('study_rooms').doc(roomId).delete();
    } catch {
      // Non-fatal cleanup
    }
  }

  res.json({ success: true, deletedRoomId: roomId });
});

function extractRoomTicket(req: Request): string | null {
  return (
    (typeof req.query.ticket === 'string' ? req.query.ticket : null) ||
    (typeof req.body?.ticket === 'string' ? req.body.ticket : null) ||
    (typeof req.headers['x-room-ticket'] === 'string' ? req.headers['x-room-ticket'] : null)
  );
}

const roomMutationRateLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
});

async function verifyRoomWriteAccess(req: Request, res: Response): Promise<{ roomId: string; peerId: string } | null> {
  const { roomId } = req.params;
  const actor = await resolveRoomActor(req, res);
  if (studyRoomHub.isPeerKicked(roomId, actor.actorId)) {
    res.status(403).json({
      success: false,
      code: 'ROOM_KICKED',
      error: 'You have been removed from this study room by the host.',
    });
    return null;
  }
  const ticket = extractRoomTicket(req);
  if (!studyRoomHub.canActorAccessRoom(roomId, actor, ticket)) {
    const exists = studyRoomHub.getRoom(roomId);
    if (!exists) {
      res.status(404).json({ success: false, error: 'Study room not found.' });
      return null;
    }
    res.status(403).json({
      success: false,
      code: 'PRIVATE_ROOM_LOCKED',
      error: 'Room code and password are required to interact with this private study room.',
    });
    return null;
  }
  if (studyRoomHub.isRoomAtCapacity(roomId, actor.actorId)) {
    res.status(409).json({
      success: false,
      code: 'ROOM_FULL',
      error: 'This study room is currently at full participant capacity.',
    });
    return null;
  }
  return { roomId, peerId: actor.actorId };
}

// POST /api/study-rooms/:roomId/kick - host removes a disruptive participant
router.post('/:roomId/kick', roomMutationRateLimit, async (req: Request, res: Response) => {
  const { roomId } = req.params;
  const actor = await resolveRoomActor(req, res);
  const targetPeerId = typeof req.body?.targetPeerId === 'string' ? req.body.targetPeerId : '';
  if (!targetPeerId.trim()) {
    res.status(400).json({ success: false, error: 'targetPeerId is required.' });
    return;
  }

  const outcome = studyRoomHub.kickPeer(roomId, actor.actorId, targetPeerId);
  if (!outcome.kicked) {
    if (outcome.reason === 'not_found') {
      res.status(404).json({ success: false, error: 'Study room not found.' });
      return;
    }
    if (outcome.reason === 'invalid_target') {
      res.status(400).json({ success: false, error: 'Cannot remove that participant.' });
      return;
    }
    res.status(403).json({ success: false, error: 'Only the room host can remove participants.' });
    return;
  }

  res.json({ success: true, kickedPeerId: targetPeerId });
});

// POST /api/study-rooms/:roomId/messages - HTTP fallback when WebSocket is unavailable
router.post('/:roomId/messages', roomMutationRateLimit, async (req: Request, res: Response) => {
  const access = await verifyRoomWriteAccess(req, res);
  if (!access) return;

  const { id, displayName, text } = req.body || {};
  const msg = studyRoomHub.addMessage(
    access.roomId,
    typeof id === 'string' ? id : '',
    access.peerId,
    typeof displayName === 'string' ? displayName : 'Scholar',
    typeof text === 'string' ? text : ''
  );
  if (!msg) {
    res.status(400).json({ success: false, error: 'Message text is required.' });
    return;
  }
  res.status(201).json({ success: true, message: msg });
});

// POST /api/study-rooms/:roomId/timer - HTTP fallback for synced timer control
router.post('/:roomId/timer', roomMutationRateLimit, async (req: Request, res: Response) => {
  const access = await verifyRoomWriteAccess(req, res);
  if (!access) return;

  const { action, mode, displayName } = req.body || {};
  if (!['start', 'pause', 'reset', 'set_mode'].includes(action)) {
    res.status(400).json({ success: false, error: 'Invalid timer action.' });
    return;
  }
  const timer = studyRoomHub.controlTimer(
    access.roomId,
    action,
    typeof displayName === 'string' ? displayName : 'Scholar',
    mode
  );
  if (!timer) {
    res.status(404).json({ success: false, error: 'Study room not found.' });
    return;
  }
  res.json({ success: true, timer });
});

// POST /api/study-rooms/:roomId/polls - HTTP fallback for creating a live poll
router.post('/:roomId/polls', roomMutationRateLimit, async (req: Request, res: Response) => {
  const access = await verifyRoomWriteAccess(req, res);
  if (!access) return;

  const { id, question, options, displayName } = req.body || {};
  const poll = studyRoomHub.createPoll(
    access.roomId,
    typeof id === 'string' ? id : '',
    typeof question === 'string' ? question : '',
    Array.isArray(options) ? options : [],
    typeof displayName === 'string' ? displayName : 'Scholar'
  );
  if (!poll) {
    res.status(400).json({ success: false, error: 'Poll question and at least 2 options are required.' });
    return;
  }
  res.status(201).json({ success: true, activePoll: poll });
});

// POST /api/study-rooms/:roomId/polls/vote - HTTP fallback for voting in a live poll
router.post('/:roomId/polls/vote', roomMutationRateLimit, async (req: Request, res: Response) => {
  const access = await verifyRoomWriteAccess(req, res);
  if (!access) return;

  const { pollId, optionIndex } = req.body || {};
  const poll = studyRoomHub.votePoll(
    access.roomId,
    String(pollId || ''),
    Number(optionIndex),
    access.peerId
  );
  if (!poll) {
    res.status(400).json({ success: false, error: 'Unable to record vote on active poll.' });
    return;
  }
  res.json({ success: true, activePoll: poll });
});

export default router;
