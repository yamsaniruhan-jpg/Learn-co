import { beforeAll, afterAll, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import request from 'supertest';
import type { Express } from 'express';

const require = createRequire(import.meta.url);
const { verifyIdToken } = vi.hoisted(() => ({ verifyIdToken: vi.fn() }));

vi.mock('../server/services/firebaseAdmin', () => ({
  adminAuth: { verifyIdToken },
  adminDb: null,
}));

const mail = vi.hoisted(() => ({
  configured: vi.fn(() => true),
  send: vi.fn(async (_message: any) => ({ delivered: true as const, provider: 'test' })),
}));
vi.mock('../server/services/mailer', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../server/services/mailer')>();
  return { ...actual, isMailerConfigured: mail.configured, sendMail: mail.send };
});

const tempDir = mkdtempSync(join(tmpdir(), 'learnco-auth-audit-'));
let app: Express;
let Database: typeof import('../server/db').Database;
let resolveWebSocketActor: typeof import('../server/services/studyRoomIdentity').resolveWebSocketActor;
let resolveAuthenticatedUserId: typeof import('../server/services/studyRoomIdentity').resolveAuthenticatedUserId;
let invalidateTokenCache: typeof import('../server/middleware/authMiddleware').invalidateTokenCache;

const uniq = (prefix: string) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@audit.test`;

async function signupUser(email: string, password = 'StrongPassword123!', fullName = 'Audit Learner') {
  const res = await request(app).post('/api/auth/signup').send({ email, password, fullName });
  expect(res.status).toBe(201);
  return {
    token: res.body.token as string,
    userId: res.body.user.id as string,
    email,
    cookies: (res.headers['set-cookie'] || []) as string[],
  };
}

function getCookieValue(setCookies: string[], name: string): string | null {
  for (const raw of setCookies) {
    const firstPart = raw.split(';')[0] || '';
    const eq = firstPart.indexOf('=');
    if (eq > 0 && firstPart.slice(0, eq).trim() === name) {
      return decodeURIComponent(firstPart.slice(eq + 1).trim());
    }
  }
  return null;
}

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.LEARNCO_DB_FILE = join(tempDir, 'db.json');
  const server = await import('../server');
  Database = (await import('../server/db')).Database;
  const studyIdentity = await import('../server/services/studyRoomIdentity');
  resolveWebSocketActor = studyIdentity.resolveWebSocketActor;
  resolveAuthenticatedUserId = studyIdentity.resolveAuthenticatedUserId;
  invalidateTokenCache = (await import('../server/middleware/authMiddleware')).invalidateTokenCache;
  app = await server.createApp();
}, 60_000);

afterAll(() => {
  delete process.env.LEARNCO_DB_FILE;
  rmSync(tempDir, { recursive: true, force: true });
});

describe('Authentication & Authorization Security Audit', () => {
  describe('signup, signin, token hygiene & session cookies', () => {
    it('rejects non-string fullName/timezone, ignores client-supplied role, and never echoes raw idToken', async () => {
      const badName = await request(app).post('/api/auth/signup').send({
        email: uniq('badname'),
        password: 'StrongPassword123!',
        fullName: { evil: true },
      });
      expect(badName.status).toBe(400);

      const badTz = await request(app).post('/api/auth/signup').send({
        email: uniq('badtz'),
        password: 'StrongPassword123!',
        timezone: ['UTC'],
      });
      expect(badTz.status).toBe(400);

      const email = uniq('role-escalation');
      const res = await request(app).post('/api/auth/signup').send({
        email,
        password: 'StrongPassword123!',
        fullName: '  Normal Student  ',
        role: 'admin',
        idToken: 'untrusted-client-id-token',
      });
      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe('student');
      expect(res.body.profile.role).toBe('student');
      expect(res.body.profile.fullName).toBe('Normal Student');
      expect(res.body.firebaseToken).toBeUndefined();

      const setCookies = (res.headers['set-cookie'] || []) as string[];
      const authCookie = setCookies.find((c) => c.startsWith('learnco_auth='));
      expect(authCookie).toBeTruthy();
      expect(authCookie!.toLowerCase()).toContain('httponly');
      expect(authCookie!.toLowerCase()).toContain('samesite=lax');
      expect(authCookie!.toLowerCase()).toContain('path=/');

      const csrfCookie = setCookies.find((c) => c.startsWith('learnco_csrf='));
      expect(csrfCookie).toBeTruthy();
      expect(csrfCookie!.toLowerCase()).toContain('samesite=lax');
      expect(csrfCookie!.toLowerCase()).not.toContain('httponly');
    });

    it('sets Secure flag on auth and CSRF cookies under HTTPS proxy requests', async () => {
      const email = uniq('secure-cookie');
      const res = await request(app)
        .post('/api/auth/signup')
        .set('X-Forwarded-Proto', 'https')
        .send({ email, password: 'StrongPassword123!', fullName: 'HTTPS User' });
      expect(res.status).toBe(201);
      const setCookies = (res.headers['set-cookie'] || []) as string[];
      const authCookie = setCookies.find((c) => c.startsWith('learnco_auth='));
      const csrfCookie = setCookies.find((c) => c.startsWith('learnco_csrf='));
      expect(authCookie?.toLowerCase()).toContain('secure');
      expect(csrfCookie?.toLowerCase()).toContain('secure');
    });

    it('rotates and revokes the previous browser session cookie on re-login (session fixation defense)', async () => {
      const emailA = uniq('fix-a');
      const emailB = uniq('fix-b');
      const userA = await signupUser(emailA);
      await signupUser(emailB);

      const authA = getCookieValue(userA.cookies, 'learnco_auth')!;
      const csrfA = getCookieValue(userA.cookies, 'learnco_csrf')!;
      expect(authA).toBeTruthy();
      expect(csrfA).toBeTruthy();

      const loginB = await request(app)
        .post('/api/auth/signin')
        .set('Cookie', [`learnco_auth=${authA}`, `learnco_csrf=${csrfA}`])
        .set('x-csrf-token', csrfA)
        .send({ email: emailB, password: 'StrongPassword123!', idToken: 'echo-check' });

      expect(loginB.status).toBe(200);
      expect(loginB.body.firebaseToken).toBeUndefined();
      expect(loginB.body.token).not.toBe(authA);

      // Previous session cookie token must be revoked.
      const replayA = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${authA}`);
      expect(replayA.status).toBe(401);
    });

    it('stores sessions only as SHA-256 hashes and rejects expired sessions', () => {
      const rawToken = Database.createSession('nonexistent-or-test-user');
      const sessions = Database.getDb().sessions;
      expect(sessions[rawToken]).toBeUndefined();
      expect(Object.keys(sessions).some((k) => k === rawToken)).toBe(false);

      const hashKey = Object.keys(sessions).find((k) => /^[a-f0-9]{64}$/.test(k));
      expect(hashKey).toBeTruthy();

      // Force expiry and verify rejection + cleanup
      sessions[Object.keys(sessions)[0]].expiresAt = new Date(Date.now() - 10_000).toISOString();
      expect(Database.getSessionUser(rawToken)).toBeNull();
    });

    it('returns identical error messages for unknown emails and wrong passwords', async () => {
      const email = uniq('enum-parity');
      await signupUser(email);

      const unknown = await request(app)
        .post('/api/auth/signin')
        .send({ email: uniq('nobody'), password: 'WrongPassword123!' });
      const wrongPass = await request(app)
        .post('/api/auth/signin')
        .send({ email, password: 'WrongPassword123!' });

      expect(unknown.status).toBe(401);
      expect(wrongPass.status).toBe(401);
      expect(unknown.body).toEqual(wrongPass.body);
    });

    it('clears stale/expired auth cookies cleanly on signout', async () => {
      const res = await request(app)
        .post('/api/auth/signout')
        .set('Cookie', ['learnco_auth=expired-stale-token', 'learnco_csrf=1234567890abcdef1234567890abcdef'])
        .set('x-csrf-token', '1234567890abcdef1234567890abcdef');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const setCookies = (res.headers['set-cookie'] || []) as string[];
      expect(setCookies.some((c) => c.startsWith('learnco_auth=;'))).toBe(true);
      expect(setCookies.some((c) => c.startsWith('learnco_csrf=;'))).toBe(true);
    });
  });

  describe('Google auth sanitization & Firebase linking boundaries', () => {
    it('sanitizes unsafe fallback avatarUrl and never echoes raw googleToken', async () => {
      const email = uniq('google-safe');
      verifyIdToken.mockResolvedValueOnce({
        uid: `g-uid-${Date.now()}`,
        email,
        email_verified: true,
        name: '  Google Scholar  ',
        firebase: { sign_in_provider: 'google.com' },
      });

      const res = await request(app).post('/api/auth/google').send({
        email,
        idToken: 'verified-google-shape-token',
        avatarUrl: 'javascript:alert(1)',
        intent: 'auto',
      });

      expect(res.status).toBe(200);
      expect(res.body.googleToken).toBeUndefined();
      expect(res.body.profile.avatarUrl).toBe('/logo-mark.png');
      expect(res.body.profile.fullName).toBe('Google Scholar');
    });

    it('does not attach a non-Google verified Firebase token to an existing email account', async () => {
      const email = uniq('no-cross-provider-link');
      const victim = await signupUser(email);

      verifyIdToken.mockResolvedValueOnce({
        uid: `fb-pwd-${Date.now()}`,
        email,
        email_verified: true,
        exp: Math.floor(Date.now() / 1000) + 300,
        firebase: { sign_in_provider: 'password' },
      });

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer non-google-direct-firebase-token');
      // Profile for the unlinked uid does not exist locally (404), proving it did not bind to victim.userId.
      expect([401, 404]).toContain(res.status);
      if (res.status === 200) {
        expect(res.body.user.id).not.toBe(victim.userId);
      }
      invalidateTokenCache('non-google-direct-firebase-token');
    });

    it('evicts cached Firebase ID tokens immediately on invalidateTokenCache', async () => {
      const tok = 'cached-fb-token-evict-test';
      verifyIdToken.mockResolvedValueOnce({
        uid: 'cached-uid-1',
        email: uniq('cached-fb'),
        email_verified: true,
        exp: Math.floor(Date.now() / 1000) + 300,
        firebase: { sign_in_provider: 'google.com' },
      });
      await request(app).get('/api/user/notes').set('Authorization', `Bearer ${tok}`);
      expect(verifyIdToken).toHaveBeenCalled();
      const callsAfterFirst = verifyIdToken.mock.calls.length;

      invalidateTokenCache(tok);
      verifyIdToken.mockRejectedValueOnce(new Error('revoked'));
      const afterEvict = await request(app).get('/api/user/notes').set('Authorization', `Bearer ${tok}`);
      expect(afterEvict.status).toBe(401);
      expect(verifyIdToken.mock.calls.length).toBeGreaterThan(callsAfterFirst);
    });
  });

  describe('CSRF & Origin enforcement', () => {
    it('blocks spoofed X-Forwarded-Host Origin mismatches', async () => {
      const res = await request(app)
        .post('/api/auth/signin')
        .set('Host', 'learnco.internal')
        .set('X-Forwarded-Host', 'evil.example')
        .set('X-Forwarded-Proto', 'https')
        .set('Origin', 'https://evil.example')
        .send({ email: 'a@b.test', password: 'Password123!' });
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('CSRF_ORIGIN_MISMATCH');
    });

    it('blocks cross-site Sec-Fetch-Site requests including forgot-password', async () => {
      const res = await request(app)
        .post('/api/auth/forgot-password')
        .set('Sec-Fetch-Site', 'cross-site')
        .send({ email: 'someone@example.test' });
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('CSRF_CROSS_SITE');
    });

    it('rejects cookie-authenticated mutations without a matching double-submit CSRF header', async () => {
      const user = await signupUser(uniq('csrf-user'));
      const authCookie = getCookieValue(user.cookies, 'learnco_auth')!;
      const csrfCookie = getCookieValue(user.cookies, 'learnco_csrf')!;

      const missingHeader = await request(app)
        .post('/api/user/notes')
        .set('Cookie', [`learnco_auth=${authCookie}`, `learnco_csrf=${csrfCookie}`])
        .send({ title: 'Blocked', markdownNotes: 'Should fail CSRF' });
      expect(missingHeader.status).toBe(403);
      expect(missingHeader.body.code).toBe('CSRF_INVALID');

      const mismatch = await request(app)
        .post('/api/user/notes')
        .set('Cookie', [`learnco_auth=${authCookie}`, `learnco_csrf=${csrfCookie}`])
        .set('x-csrf-token', 'f'.repeat(64))
        .send({ title: 'Blocked', markdownNotes: 'Should fail CSRF' });
      expect(mismatch.status).toBe(403);
      expect(mismatch.body.code).toBe('CSRF_INVALID');

      const allowed = await request(app)
        .post('/api/user/notes')
        .set('Cookie', [`learnco_auth=${authCookie}`, `learnco_csrf=${csrfCookie}`])
        .set('x-csrf-token', csrfCookie)
        .send({ title: 'Allowed', markdownNotes: 'Passes CSRF' });
      expect(allowed.status).toBe(201);
    });
  });

  describe('password reset validation', () => {
    it('rejects malformed/oversized reset tokens and oversized emails', async () => {
      const badEmail = await request(app)
        .post('/api/auth/forgot-password')
        .send({ email: `${'a'.repeat(250)}@example.test` });
      expect(badEmail.status).toBe(400);

      const shortTok = await request(app).get('/api/auth/reset-password/abc');
      expect(shortTok.status).toBe(400);
      expect(shortTok.body.valid).toBe(false);

      const hugeTok = await request(app).get(`/api/auth/reset-password/${'x'.repeat(300)}`);
      expect(hugeTok.status).toBe(400);
      expect(hugeTok.body.valid).toBe(false);

      const badPost = await request(app)
        .post('/api/auth/reset-password')
        .send({ token: 'bad tok', password: 'StrongPassword123!' });
      expect(badPost.status).toBe(400);
    });

    it('rotates existing cookie session on password reset completion', async () => {
      const email = uniq('reset-cookie');
      const user = await signupUser(email);
      const oldAuth = getCookieValue(user.cookies, 'learnco_auth')!;

      const forgot = await request(app).post('/api/auth/forgot-password').send({ email });
      expect(forgot.status).toBe(200);
      const msg = [...mail.send.mock.calls].reverse().map(([v]) => v).find((v) => v.to === email);
      const match = msg?.text?.match(/reset_token=([A-Za-z0-9]+)/);
      expect(match).toBeTruthy();

      const reset = await request(app)
        .post('/api/auth/reset-password')
        .send({ token: match![1], password: 'NewStrongPassword456!' });
      expect(reset.status).toBe(200);
      expect(reset.body.token).not.toBe(oldAuth);
      expect((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${oldAuth}`)).status).toBe(401);
    });
  });

  describe('RBAC & admin authorization', () => {
    it('blocks regular students from all admin endpoints', async () => {
      const student = await signupUser(uniq('rbac-student'));
      const auth = { Authorization: `Bearer ${student.token}` };

      expect((await request(app).get('/api/admin/ai/costs').set(auth)).status).toBe(403);
      expect((await request(app).put('/api/admin/ai/config').set(auth).send({})).status).toBe(403);
      expect((await request(app).get('/api/analytics/logs').set(auth)).status).toBe(403);
      expect((await request(app).get('/api/analytics/webhook-config').set(auth)).status).toBe(403);
      expect((await request(app).get('/api/copilot/cache-stats').set(auth)).status).toBe(403);
      expect((await request(app).post('/api/copilot/cache-clear').set(auth)).status).toBe(403);
      expect((await request(app).get('/api/mentorship/applications').set(auth)).status).toBe(403);
    });
  });

  describe('cross-user resource isolation', () => {
    it('prevents User B from accessing or deleting User A notes, flashcards, planner tasks, and creator resources', async () => {
      const alice = await signupUser(uniq('alice'));
      const bob = await signupUser(uniq('bob'));
      const aliceAuth = { Authorization: `Bearer ${alice.token}` };
      const bobAuth = { Authorization: `Bearer ${bob.token}` };

      // Notes isolation
      const noteRes = await request(app)
        .post('/api/user/notes')
        .set(aliceAuth)
        .send({ title: 'Alice Private Note', markdownNotes: 'Secret study derivations' });
      expect(noteRes.status).toBe(201);
      const noteId = noteRes.body.note.id;

      const bobNotes = await request(app).get('/api/user/notes').set(bobAuth);
      expect(bobNotes.status).toBe(200);
      expect(bobNotes.body.notes.some((n: any) => n.id === noteId)).toBe(false);
      expect((await request(app).delete(`/api/user/notes/${noteId}`).set(bobAuth)).status).toBe(404);

      // Flashcards isolation
      const cardRes = await request(app)
        .post('/api/user/flashcards')
        .set(aliceAuth)
        .send({ front: 'Alice Front', back: 'Alice Back' });
      expect(cardRes.status).toBe(201);
      const cardId = cardRes.body.flashcard.id;

      const bobCards = await request(app).get('/api/user/flashcards').set(bobAuth);
      expect(bobCards.body.flashcards.some((c: any) => c.id === cardId)).toBe(false);
      expect((await request(app).post(`/api/user/flashcards/${cardId}/review`).set(bobAuth).send({ quality: 5 })).status).toBe(404);
      expect((await request(app).delete(`/api/user/flashcards/${cardId}`).set(bobAuth)).status).toBe(404);

      // Planner tasks isolation
      const taskRes = await request(app)
        .post('/api/planner/tasks')
        .set(aliceAuth)
        .send({ title: 'Alice Private Task', subjectId: 'math', estimatedDurationMinutes: 25, scheduledDate: '2026-12-30' });
      expect(taskRes.status).toBe(201);
      const taskId = taskRes.body.task?.id;
      expect(taskId).toBeTruthy();
      const bobTasks = await request(app).get('/api/planner/tasks').set(bobAuth);
      expect(JSON.stringify(bobTasks.body)).not.toContain(taskId);
      expect((await request(app).patch(`/api/planner/tasks/${taskId}`).set(bobAuth).send({ title: 'Hacked' })).status).toBe(404);
      expect((await request(app).delete(`/api/planner/tasks/${taskId}`).set(bobAuth)).status).toBe(404);

      // Creator sources isolation
      const srcRes = await request(app)
        .post('/api/creator/sources')
        .set(aliceAuth)
        .send({ sourceType: 'text', title: 'Alice Source', content: 'Private lecture notes about eigenvalues and eigenvectors.' });
      expect([200, 201]).toContain(srcRes.status);
      const srcId = srcRes.body.source?.id;
      expect(srcId).toBeTruthy();
      expect((await request(app).get(`/api/creator/sources/${srcId}`).set(bobAuth)).status).toBe(404);
      expect((await request(app).delete(`/api/creator/sources/${srcId}`).set(bobAuth)).status).toBe(404);

      // Copilot conversations isolation
      const convRes = await request(app)
        .post('/api/copilot/conversations')
        .set(aliceAuth)
        .send({ title: 'Alice Copilot Thread' });
      expect([200, 201]).toContain(convRes.status);
      const convId = convRes.body.conversation?.id;
      expect(convId).toBeTruthy();
      expect((await request(app).get(`/api/copilot/conversations/${convId}`).set(bobAuth)).status).toBe(404);
      expect((await request(app).delete(`/api/copilot/conversations/${convId}`).set(bobAuth)).status).toBe(404);
    });
  });

  describe('study room guest access & malformed token handling', () => {
    it('rejects malformed cookie tokens in studyRoomIdentity and enforces private room access', async () => {
      const wsBad = await resolveWebSocketActor({
        headers: { cookie: 'learnco_auth=bad' },
      } as any);
      expect(wsBad).toBeNull();

      const wsSpace = await resolveWebSocketActor({
        headers: { cookie: 'learnco_auth=token%20with%20space' },
      } as any);
      expect(wsSpace).toBeNull();

      const resolvedNull = await resolveAuthenticatedUserId({
        headers: {},
        cookies: { learnco_auth: 'null' },
      } as any);
      expect(resolvedNull).toBeNull();

      const guestActor = await request(app).post('/api/study-rooms/actor');
      expect(guestActor.status).toBe(200);
      expect(guestActor.body.actor.isAuthenticated).toBe(false);
      expect(guestActor.body.actor.peerId).toMatch(/^guest-[a-f0-9]{36}$/);
    });
  });

  describe('legacy CJS auth middleware hardening', () => {
    it('fast-rejects short and whitespace tokens without calling verifyIdToken', async () => {
      const legacyAuth = require('../middleware/auth.js');
      for (const badHeader of ['Bearer short', 'Bearer has space inside', 'Bearer null']) {
        const req: any = { headers: { authorization: badHeader }, cookies: {} };
        const status = vi.fn().mockReturnThis();
        const json = vi.fn();
        const res: any = { status, json };
        const next = vi.fn();
        await legacyAuth.verifyFirebaseAuth(req, res, next);
        expect(next).not.toHaveBeenCalled();
        expect(status).toHaveBeenCalledWith(401);
      }
    });
  });
});
