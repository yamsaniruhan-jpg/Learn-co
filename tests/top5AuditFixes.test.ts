import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import type { Express } from 'express';
import { Database, getDateInTimezone } from '../server/db';
import { CopilotGateway } from '../server/services/copilotGateway';
import { __copilotIdempotencyInternals } from '../server/routes/copilotRoutes';
import { securityHeaders } from '../server/middleware/securityHeaders';
import {
  computeCurrentStreakStatus,
  formatDateToDateKey,
  getDefaultStreakData,
} from '../src/utils/streakManager';

let app: Express;
let tzToken: string;
let tzUserId: string;
let copilotToken: string;
let copilotUserId: string;
let photoToken: string;

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
const VALID_PNG = {
  mimeType: 'image/png',
  data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42Y=', // 1x1 png pixels
  name: 'question.png',
};

async function signup(name: string, timezone?: string) {
  const res = await request(app)
    .post('/api/auth/signup')
    .send({ email: `${name}-${Date.now()}@example.test`, password: 'Password123', fullName: name, timezone });
  expect(res.status).toBe(201);
  return res.body;
}

beforeAll(async () => {
  process.env.FIREBASE_ADMIN_DISABLED = 'true';
  vi.stubEnv('GEMINI_API_KEY', '');
  app = await (await import('../server')).createApp();
  const tzUser = await signup('tz-hop', 'Pacific/Kiritimati');
  tzToken = tzUser.token;
  tzUserId = tzUser.user.id;
  const copilotUser = await signup('copilot-idem');
  copilotToken = copilotUser.token;
  copilotUserId = copilotUser.user.id;
  const photoUser = await signup('photo-quota');
  photoToken = photoUser.token;
}, 60000);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Top-5 #1: timezone quota hopping is locked down', () => {
  it('does not reset daily quotas when the timezone hops backwards, and enforces a change cooldown', async () => {
    const gam = Database.getGamification(tzUserId)!;
    gam.dailyDoubtsAskedToday = 25;
    gam.dailyQuestionsSolvedToday = 25;

    const before = await request(app).get('/api/copilot/quota').set(auth(tzToken));
    expect(before.body.quota.used).toBe(25);

    // First (legitimate) change: Pacific/Kiritimati (UTC+14) -> Etc/GMT+12 (UTC-12).
    const hop = await request(app)
      .put('/api/user/profile')
      .set(auth(tzToken))
      .send({ timezone: 'Etc/GMT+12' });
    expect(hop.status).toBe(200);
    expect(hop.body.profile.timezone).toBe('Etc/GMT+12');

    // Monotonic reset: the new local date is earlier than lastQuotaResetDate,
    // so counters must NOT reset.
    const after = await request(app).get('/api/copilot/quota').set(auth(tzToken));
    expect(after.body.quota.used).toBe(25);
    const quotas = Database.getUserDailyQuotas(tzUserId);
    expect(quotas.questions.used).toBe(25);
    expect(quotas.doubts.used).toBe(25);
    expect(quotas.timezone).toBe('Etc/GMT+12');
    // resetsAt is the real next local midnight in the user timezone (not now+24h labelled UTC).
    const resetsAt = new Date(quotas.resetsAt);
    expect(resetsAt.getTime()).toBeGreaterThan(Date.now());
    expect(resetsAt.getTime()).toBeLessThan(Date.now() + 36 * 60 * 60 * 1000);
    expect(getDateInTimezone('Etc/GMT+12', resetsAt)).not.toBe(
      getDateInTimezone('Etc/GMT+12', new Date())
    );

    // Re-sending the same timezone is a no-op and succeeds during cooldown.
    const same = await request(app)
      .put('/api/user/profile')
      .set(auth(tzToken))
      .send({ timezone: 'Etc/GMT+12' });
    expect(same.status).toBe(200);

    // A second change inside 24h is rejected with the cooldown code.
    const secondHop = await request(app)
      .put('/api/user/profile')
      .set(auth(tzToken))
      .send({ timezone: 'Pacific/Kiritimati' });
    expect(secondHop.status).toBe(429);
    expect(secondHop.body.code).toBe('TIMEZONE_CHANGE_COOLDOWN');

    // Invalid IANA zones are rejected outright.
    const invalid = await request(app)
      .put('/api/user/profile')
      .set(auth(tzToken))
      .send({ timezone: 'Not/AZone' });
    expect(invalid.status).toBe(400);
    expect(invalid.body.code).toBe('INVALID_TIMEZONE');
  });
});

describe('Top-5 #2: copilot idempotency (bounded, settle-on-failure, stream dedup)', () => {
  it('prunes expired entries and caps the completed store at 2000', () => {
    const { completedCopilotChat, pruneCompletedCopilotChat } = __copilotIdempotencyInternals;
    const keys: string[] = [];
    try {
      const now = Date.now();
      for (let i = 0; i < 2100; i += 1) {
        const key = `bound-test-${copilotUserId}-${i}`;
        keys.push(key);
        completedCopilotChat.set(key, { payload: { ok: true }, expiresAt: now + 60_000 });
      }
      completedCopilotChat.set('bound-test-expired', { payload: {}, expiresAt: now - 1 });
      pruneCompletedCopilotChat(now);
      expect(completedCopilotChat.has('bound-test-expired')).toBe(false);
      expect(completedCopilotChat.size).toBeLessThanOrEqual(2000);
    } finally {
      for (const key of keys) completedCopilotChat.delete(key);
      completedCopilotChat.delete('bound-test-expired');
    }
  });

  it('deduplicates sequential /chat retries with the same idempotencyKey (one generation, one doubt)', async () => {
    const generate = vi
      .spyOn(CopilotGateway, 'generate')
      .mockResolvedValue({
        reply: 'Synthetic answer',
        modelUsed: 'synthetic',
        citations: [],
        toolCalls: [],
      } as any);
    const before = await request(app).get('/api/copilot/quota').set(auth(copilotToken));
    const body = {
      prompt: 'Explain Newton second law force and acceleration',
      mode: 'conceptual_explainer',
      idempotencyKey: 'seq-dedup-key-1',
    };
    const first = await request(app).post('/api/copilot/chat').set(auth(copilotToken)).send(body);
    const second = await request(app).post('/api/copilot/chat').set(auth(copilotToken)).send(body);
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(second.body.deduplicated).toBe(true);
    expect(generate).toHaveBeenCalledOnce();
    const after = await request(app).get('/api/copilot/quota').set(auth(copilotToken));
    expect(after.body.quota.used).toBe(before.body.quota.used + 1);
  });

  it('settles waiters and allows retry after a generation failure (no hang, generic error)', async () => {
    const generate = vi
      .spyOn(CopilotGateway, 'generate')
      .mockRejectedValueOnce(new Error('boom-secret-detail'))
      .mockResolvedValue({
        reply: 'Recovered answer',
        modelUsed: 'synthetic',
        citations: [],
        toolCalls: [],
      } as any);
    const before = await request(app).get('/api/copilot/quota').set(auth(copilotToken));
    const body = {
      prompt: 'Derive the quadratic formula step by step',
      mode: 'exam_solver',
      idempotencyKey: 'fail-then-retry-key',
    };
    const first = await request(app).post('/api/copilot/chat').set(auth(copilotToken)).send(body);
    expect(first.status).toBe(500);
    expect(first.body.error).toBe('Copilot generation failed. Please try again.');
    expect(JSON.stringify(first.body)).not.toContain('boom-secret-detail');
    // Doubt quota was refunded on failure.
    const mid = await request(app).get('/api/copilot/quota').set(auth(copilotToken));
    expect(mid.body.quota.used).toBe(before.body.quota.used);

    const retry = await Promise.race([
      request(app).post('/api/copilot/chat').set(auth(copilotToken)).send(body),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('retry hung')), 10000)),
    ]);
    expect(retry.status).toBe(200);
    expect(generate).toHaveBeenCalledTimes(2);
  }, 30000);

  it('deduplicates concurrent /stream requests with the same idempotencyKey', async () => {
    let release!: (value: any) => void;
    const generate = vi
      .spyOn(CopilotGateway, 'generate')
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            release = resolve;
          })
      );
    const before = await request(app).get('/api/copilot/quota').set(auth(copilotToken));
    const body = {
      prompt: 'Explain photosynthesis for a biology exam',
      mode: 'conceptual_explainer',
      idempotencyKey: 'stream-concurrent-key',
    };
    // .then() starts the (otherwise lazy) supertest requests immediately.
    const firstP = request(app).post('/api/copilot/stream').set(auth(copilotToken)).send(body).then((r) => r);
    const secondP = request(app).post('/api/copilot/stream').set(auth(copilotToken)).send(body).then((r) => r);
    await vi.waitFor(() => expect(release).toBeTypeOf('function'));
    // Give the duplicate request time to attach to the in-flight slot.
    await new Promise((r) => setTimeout(r, 150));
    release({ reply: 'Synthetic stream answer', modelUsed: 'synthetic', citations: [], toolCalls: [] });
    const [first, second] = await Promise.all([firstP, secondP]);
    expect(generate).toHaveBeenCalledOnce();
    expect(first.text).toContain('Synthetic stream answer');
    expect(second.text).toContain('Synthetic stream answer');
    const after = await request(app).get('/api/copilot/quota').set(auth(copilotToken));
    expect(after.body.quota.used).toBe(before.body.quota.used + 1);
  }, 30000);
});

describe('Top-5 #4 (server): daily photo quota is enforced server-side', () => {
  it('allows 3 photos/day and rejects the 4th with 429 without charging a doubt', async () => {
    const generate = vi
      .spyOn(CopilotGateway, 'generate')
      .mockResolvedValue({
        reply: 'Synthetic answer',
        modelUsed: 'synthetic',
        citations: [],
        toolCalls: [],
      } as any);
    const statuses: number[] = [];
    for (let i = 0; i < 4; i += 1) {
      const res = await request(app)
        .post('/api/copilot/chat')
        .set(auth(photoToken))
        .send({
          prompt: 'Solve this physics problem from the photo',
          mode: 'exam_solver',
          imageAttachment: VALID_PNG,
          idempotencyKey: `photo-key-${i}`,
        });
      statuses.push(res.status);
      if (i === 3) {
        expect(res.body.code).toBe('DAILY_PHOTO_LIMIT_REACHED');
      }
    }
    expect(statuses).toEqual([200, 200, 200, 429]);
    expect(generate).toHaveBeenCalledTimes(3);
    const quota = await request(app).get('/api/copilot/quota').set(auth(photoToken));
    expect(quota.body.quota.used).toBe(3);
  });
});

describe('Top-5 #3 (CSP): X-Forwarded-Host cannot inject a ws origin', () => {
  it('only reflects allowlisted real Host values into connect-src', async () => {
    const tiny = express();
    tiny.use(securityHeaders);
    tiny.get('/', (_req, res) => res.send('ok'));

    const attacker = await request(tiny)
      .get('/')
      .set('X-Forwarded-Host', 'attacker.example')
      .set('X-Forwarded-Proto', 'https')
      .set('Host', 'learn-co.ai.studio');
    const attackerCsp = attacker.headers['content-security-policy'] || '';
    expect(attackerCsp).not.toContain('attacker.example');

    const evilHost = await request(tiny).get('/').set('Host', 'evil.example');
    const evilCsp = evilHost.headers['content-security-policy'] || '';
    expect(evilCsp).not.toContain('evil.example');
    expect(evilCsp).not.toContain('ws://evil.example');
  });
});

describe('Top-5 #5 (streak): loading never inflates the streak', () => {
  it('defaults to zero and does not increment for opening the app on a later day', () => {
    const fresh = getDefaultStreakData();
    expect(fresh.currentStreak).toBe(0);
    expect(fresh.lastActiveDate).toBe('');

    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const data = { ...getDefaultStreakData(3, 5), lastActiveDate: formatDateToDateKey(yesterday) };
    const loaded = computeCurrentStreakStatus(data, 'some-user');
    expect(loaded.currentStreak).toBe(3);
    expect(loaded.isStreakActiveToday).toBe(false);
    expect(loaded.streakStatus).toBe('AT_RISK');

    const longAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
    const broken = computeCurrentStreakStatus(
      { ...getDefaultStreakData(4, 6), lastActiveDate: formatDateToDateKey(longAgo) },
      'some-user'
    );
    expect(broken.currentStreak).toBe(0);
    expect(broken.streakStatus).toBe('BROKEN');
    expect(broken.longestStreak).toBe(6);
  });
});
