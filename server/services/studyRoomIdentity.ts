import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import type http from 'node:http';
import { Database } from '../db';
import { resolveSessionFromSql } from '../../src/db/persistence';
import { AUTH_COOKIE_NAME, isSecureRequest } from '../middleware/csrf';

export const ROOM_ACTOR_COOKIE = 'learnco_room_actor';
const ACTOR_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const LOCAL_ACTOR_SECRET = crypto.randomBytes(32).toString('hex');

function getActorSecret(): string {
  return process.env.STUDY_ROOM_SECRET || process.env.SESSION_SECRET || LOCAL_ACTOR_SECRET;
}

function signActor(actorId: string): string {
  return crypto.createHmac('sha256', getActorSecret()).update(actorId).digest('hex');
}

function safeEqualHex(a: string, b: string): boolean {
  try {
    const left = Buffer.from(a, 'hex');
    const right = Buffer.from(b, 'hex');
    if (left.length !== right.length) return false;
    return crypto.timingSafeEqual(left, right);
  } catch {
    return false;
  }
}

export function createGuestActorId(): string {
  return `guest-${crypto.randomBytes(18).toString('hex')}`;
}

export function serializeActorCookie(actorId: string): string {
  return `${actorId}.${signActor(actorId)}`;
}

export function parseActorCookie(raw?: string | null): string | null {
  if (typeof raw !== 'string') return null;
  const idx = raw.lastIndexOf('.');
  if (idx <= 0) return null;
  const actorId = raw.slice(0, idx);
  const signature = raw.slice(idx + 1);
  if (!/^guest-[a-f0-9]{36}$/.test(actorId)) return null;
  return safeEqualHex(signActor(actorId), signature) ? actorId : null;
}

export function roomActorCookieOptions(req: Request) {
  return {
    httpOnly: true,
    secure: isSecureRequest(req),
    sameSite: 'lax' as const,
    path: '/',
    maxAge: ACTOR_MAX_AGE_MS,
  };
}

function parseCookieHeader(header?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(value);
    } catch {
      out[key] = value;
    }
  }
  return out;
}

function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (typeof header === 'string' && header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    if (token && token !== 'null' && token !== 'undefined') return token;
  }
  return null;
}

function isCandidateSessionToken(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  return trimmed.length >= 8 && trimmed.length <= 4096 && !/\s/.test(trimmed) && trimmed !== 'null' && trimmed !== 'undefined';
}

function getRequestToken(req: Request): string | null {
  const bearer = getBearerToken(req);
  if (bearer && isCandidateSessionToken(bearer)) return bearer;
  const cookie = req.cookies?.[AUTH_COOKIE_NAME];
  if (isCandidateSessionToken(cookie)) return cookie.trim();
  return null;
}

export async function resolveAuthenticatedUserId(req: Request): Promise<string | null> {
  const token = getRequestToken(req);
  if (!token) return null;
  const localUser = Database.getSessionUser(token);
  if (localUser?.id) return localUser.id;
  const sqlResolved = await resolveSessionFromSql(token).catch(() => null);
  if (sqlResolved?.user?.id) {
    Database.cacheResolvedSqlIdentity({ ...sqlResolved, token });
    return sqlResolved.user.id;
  }
  return null;
}

export interface RoomActor {
  /** Stable server-derived identity used for peer/host comparisons. */
  actorId: string;
  /** Authenticated user id, or null for a server-issued guest actor. */
  userId: string | null;
  /** True when the actor was resolved from an authenticated session. */
  isAuthenticated: boolean;
}

/**
 * Resolve the request actor. Client-provided peer IDs are never trusted.
 * Authenticated sessions map to `user-<id>`; anonymous callers get a signed
 * HttpOnly actor cookie that persists across requests.
 */
export async function resolveRoomActor(req: Request, res: Response): Promise<RoomActor> {
  const userId = await resolveAuthenticatedUserId(req);
  if (userId) {
    return { actorId: `user-${userId}`, userId, isAuthenticated: true };
  }

  const existing = parseActorCookie(req.cookies?.[ROOM_ACTOR_COOKIE]);
  if (existing) {
    return { actorId: existing, userId: null, isAuthenticated: false };
  }

  const actorId = createGuestActorId();
  res.cookie(ROOM_ACTOR_COOKIE, serializeActorCookie(actorId), roomActorCookieOptions(req));
  return { actorId, userId: null, isAuthenticated: false };
}

/**
 * Resolve a WebSocket actor from the upgrade request. Requires either a valid
 * session cookie or a previously issued signed guest actor cookie. Unknown
 * unauthenticated clients receive a fresh server-side guest actor, but cannot
 * choose or reuse another client's identity.
 */
export async function resolveWebSocketActor(request: http.IncomingMessage): Promise<RoomActor | null> {
  const cookies = parseCookieHeader(request.headers.cookie);
  const token = cookies[AUTH_COOKIE_NAME];
  if (token && token !== 'null' && token !== 'undefined') {
    if (!isCandidateSessionToken(token)) {
      return null;
    }
    const cleanToken = token.trim();
    const localUser = Database.getSessionUser(cleanToken);
    if (localUser?.id) {
      return { actorId: `user-${localUser.id}`, userId: localUser.id, isAuthenticated: true };
    }
    const sqlResolved = await resolveSessionFromSql(cleanToken).catch(() => null);
    if (sqlResolved?.user?.id) {
      Database.cacheResolvedSqlIdentity({ ...sqlResolved, token: cleanToken });
      return {
        actorId: `user-${sqlResolved.user.id}`,
        userId: sqlResolved.user.id,
        isAuthenticated: true,
      };
    }
    return null;
  }

  const guestActor = parseActorCookie(cookies[ROOM_ACTOR_COOKIE]);
  if (guestActor) {
    return { actorId: guestActor, userId: null, isAuthenticated: false };
  }

  // First-time anonymous socket: issue a server-generated identity. It cannot
  // be supplied by the client, and subsequent HTTP calls will keep it sticky
  // when the server sets the signed actor cookie on the next response.
  return { actorId: createGuestActorId(), userId: null, isAuthenticated: false };
}

export function peerIdForActor(actor: RoomActor): string {
  return actor.actorId;
}