import { beforeAll, describe, expect, it, vi } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import type { Express } from 'express';

vi.mock('../server/services/firebaseAdmin', () => ({ adminAuth: null, adminDb: null }));

let app: Express;
let Database: typeof import('../server/db').Database;
let aliceToken: string;
let aliceId: string;
let bobToken: string;
let bobId: string;

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
const post = (path: string, token: string, body: any) =>
  request(app).post(path).set(auth(token)).send(body);

async function signup(label: string) {
  const res = await request(app).post('/api/auth/signup').send({
    email: `${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`,
    password: 'Password123!',
    fullName: label,
  });
  expect(res.status).toBe(201);
  return res.body;
}

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.LEARNCO_DB_FILE = join(mkdtempSync(join(tmpdir(), 'learnco-p4-')), 'db.json');
  app = await (await import('../server')).createApp();
  Database = (await import('../server/db')).Database;

  const alice = await signup('p4-alice');
  aliceToken = alice.token;
  aliceId = alice.user.id;

  const bob = await signup('p4-bob');
  bobToken = bob.token;
  bobId = bob.user.id;

  await request(app).get('/api/achievers/state').set(auth(aliceToken));
  await request(app).get('/api/achievers/state').set(auth(bobToken));
});

describe('P4 Achievers reward integrity', () => {
  it('derives boss rewards and damage server-side, and only pays quest first clears', async () => {
    const before = Database.getAchieversProfile(aliceId)!;
    const boss = (await import('../src/data/achieversData')).RPG_BOSSES.find(
      (entry) => entry.id === before.currentBossId
    )!;
    const quest = boss.quests[0];

    const forged = await post('/api/achievers/boss-strike', aliceToken, {
      questId: quest.id,
      damage: 999999,
      xpReward: 999999,
      goldReward: 999999,
      isCritical: true,
    });
    expect(forged.status).toBe(200);
    expect(forged.body.xpGain).toBe(45);
    expect(forged.body.goldGain).toBeLessThan(300);
    expect(forged.body.goldGain).not.toBe(999999);
    expect(forged.body.finalDamage).toBeLessThan(5000);

    const firstXp = forged.body.profile.xp;
    const replay = await post('/api/achievers/boss-strike', aliceToken, {
      questId: quest.id,
      xpReward: 999999,
      goldReward: 999999,
    });
    expect(replay.status).toBe(200);
    expect(replay.body.xpGain).toBe(0);
    expect(replay.body.goldGain).toBe(0);
    expect(replay.body.profile.xp).toBe(firstXp);

    const freeForge = await post('/api/achievers/boss-strike', aliceToken, {
      damage: 999999,
      category: 'physics',
      isCritical: true,
      xpReward: 999999,
      goldReward: 999999,
    });
    expect(freeForge.status).toBe(200);
    expect(freeForge.body.xpGain).toBe(0);
    expect(freeForge.body.goldGain).toBe(0);
    expect(freeForge.body.profile.xp).toBe(firstXp);
  });

  it('accepts only known coding lessons and activity badge claims once', async () => {
    const unknownLesson = await post('/api/achievers/coding-lesson', aliceToken, {
      lessonId: 'attacker-invented-lesson',
    });
    expect(unknownLesson.status).toBe(400);

    const lessons = (await import('../src/data/achieversData')).CODING_COURSES;
    const knownLesson = lessons[0].lessons[0];
    const wrongCheckpoint = await post('/api/achievers/coding-lesson', aliceToken, {
      lessonId: knownLesson.id,
      checkpointIndex: (knownLesson.correctOptionIndex + 1) % 4,
    });
    expect(wrongCheckpoint.status).toBe(400);
    expect(Database.getAchieversProfile(aliceId)!.completedCodingLessons).not.toContain(knownLesson.id);

    const rightCheckpoint = await post('/api/achievers/coding-lesson', aliceToken, {
      lessonId: knownLesson.id,
      checkpointIndex: knownLesson.correctOptionIndex,
    });
    expect(rightCheckpoint.status).toBe(200);
    expect(rightCheckpoint.body.profile.completedCodingLessons).toContain(knownLesson.id);

    const badBadge = await post('/api/achievers/badge', aliceToken, { badgeId: 'Forged Badge' });
    expect(badBadge.status).toBe(400);

    const autoBadge = await post('/api/achievers/badge', aliceToken, { badgeId: 'Boss Slayer' });
    expect(autoBadge.status).toBe(400);

    const first = await post('/api/achievers/badge', aliceToken, { badgeId: 'Graph Explorer' });
    expect(first.status).toBe(200);
    const xpAfterFirst = first.body.profile.xp;

    const replay = await post('/api/achievers/badge', aliceToken, { badgeId: 'Graph Explorer' });
    expect(replay.status).toBe(200);
    expect(replay.body.profile.xp).toBe(xpAfterFirst);
  });

  it('validates custom tests from a server-issued attempt instead of client grading', async () => {
    const generate = await post('/api/achievers/custom-test', aliceToken, {
      topic: 'Physics',
      difficulty: 'medium',
    });
    // AI may be unavailable in test; seed a deterministic server-side attempt
    // to prove the secure submission contract directly.
    const profile = Database.getAchieversProfile(aliceId)!;
    if (generate.status !== 200) {
      profile.pendingCustomTest = {
        id: 'p4-custom-test',
        topic: 'Physics',
        questions: [
          {
            id: 'p4-q1',
            prompt: '2 + 2?',
            options: ['1', '2', '3', '4'],
            correctIndex: 3,
            explanation: 'Arithmetic',
            topic: 'Math',
          },
        ],
        createdAt: new Date().toISOString(),
      };
      Database.saveAchieversProfile(profile);
    }
    const testId = generate.status === 200 ? generate.body.testId : 'p4-custom-test';
    const testAnswers = generate.status === 200
      ? Object.fromEntries(generate.body.questions.map((question: any) => [question.id, 0]))
      : { 'p4-q1': 3 };

    const forged = await post('/api/achievers/custom-test/submit', aliceToken, {
      testId,
      answers: testAnswers,
      score: 999,
      damage: 999999,
      xpReward: 999999,
      goldReward: 999999,
    });
    expect(forged.status).toBe(200);
    expect(forged.body.xpGain).toBeLessThan(100);
    expect(forged.body.goldGain).toBeLessThan(300);
    expect(forged.body.goldGain).not.toBe(999999);
    expect(forged.body.finalDamage).toBeLessThan(1000);

    const replay = await post('/api/achievers/custom-test/submit', aliceToken, {
      testId,
      answers: testAnswers,
    });
    expect(replay.status).toBe(400);
  });
});

describe('P4 shared-state mutation authorization', () => {
  it('prevents ordinary users from advancing or failing an active raid', async () => {
    const globalState = Database.getAchieversGlobal('season1')!;
    globalState.raid.currentHp = globalState.raid.maxHp;
    globalState.raid.lastOutcome = 'active';
    globalState.raid.deadlineAtMs = Date.now() + 60 * 60 * 1000;
    Database.saveAchieversGlobal(globalState);

    const nextRound = await post('/api/achievers/global/next-round', bobToken, {});
    expect(nextRound.status).toBe(400);
    expect(Database.getAchieversGlobal('season1')!.raid.roundNumber).toBe(globalState.raid.roundNumber);

    const loss = await post('/api/achievers/global/loss', bobToken, {
      roundNumber: globalState.raid.roundNumber,
    });
    // A player may suffer their own siege penalty, but an early client timeout
    // must not mark the shared raid failed.
    expect(loss.status).toBe(200);
    expect(Database.getAchieversGlobal('season1')!.raid.lastOutcome).toBe('active');
  });

  it('requires claimed, active bounties and limits bounty creation', async () => {
    const globalState = Database.getAchieversGlobal('season1')!;
    const seeded = globalState.bounties[0];
    const seededBefore = seeded.currentDamage;

    const unclaimed = await post('/api/achievers/bounties', bobToken, {
      action: 'strike',
      bountyId: seeded.id,
      damage: 400,
    });
    expect(unclaimed.status).toBe(400);
    expect(Database.getAchieversGlobal('season1')!.bounties.find((b) => b.id === seeded.id)!.currentDamage).toBe(
      seededBefore
    );
    // Seed pre-existing bounties are unclaimed; claim then strike.
    const claim = await post('/api/achievers/bounties', bobToken, {
      action: 'claim',
      bountyId: seeded.id,
    });
    expect(claim.status).toBe(200);

    const strike = await post('/api/achievers/bounties', bobToken, {
      action: 'strike',
      bountyId: seeded.id,
      damage: 999999,
    });
    expect(strike.status).toBe(200);
    expect(strike.body.globalState.bounties.find((b: any) => b.id === seeded.id).currentDamage).toBeLessThanOrEqual(
      seeded.targetDamage
    );

    const created: string[] = [];
    for (let i = 0; i < 5; i += 1) {
      const res = await post('/api/achievers/bounties', aliceToken, {
        action: 'create',
        title: `P4 bounty ${i}`,
        subject: 'physics',
        targetDamage: 1000000,
      });
      if (res.status === 200) {
        const newest = res.body.globalState.bounties[0];
        created.push(newest.id);
        expect(newest.targetDamage).toBeLessThanOrEqual(5000);
      } else {
        expect(res.status).toBe(400);
      }
    }
    expect(created.length).toBeLessThanOrEqual(3);
  });

  it('limits topic proposals to one per user per day and rejects duplicates', async () => {
    const first = await post('/api/achievers/weekly/propose', bobToken, {
      title: 'P4 unique topic',
    });
    expect(first.status).toBe(200);

    const duplicate = await post('/api/achievers/weekly/propose', aliceToken, {
      title: 'p4 unique topic',
    });
    expect(duplicate.status).toBe(400);

    const second = await post('/api/achievers/weekly/propose', bobToken, {
      title: 'Another P4 topic',
    });
    expect(second.status).toBe(400);
  });

  it('does not let repeated raid hits farm round rewards', async () => {
    const globalState = Database.getAchieversGlobal('season1')!;
    globalState.raid.currentHp = globalState.raid.maxHp;
    globalState.raid.lastOutcome = 'active';
    globalState.raid.roundNumber += 1;
    globalState.raid.deadlineAtMs = Date.now() + 60 * 60 * 1000;
    Database.saveAchieversGlobal(globalState);

    const first = await post('/api/achievers/global/strike', aliceToken, { damage: 999999 });
    expect(first.status).toBe(200);
    expect(first.body.profile.xp).toBeGreaterThan(0);
    const xpAfterFirst = first.body.profile.xp;
    const goldAfterFirst = first.body.profile.gold;

    const second = await post('/api/achievers/global/strike', aliceToken, { damage: 100 });
    expect(second.status).toBe(200);
    expect(second.body.profile.xp).toBe(xpAfterFirst);
    expect(second.body.profile.gold).toBe(goldAfterFirst);
  });
});

describe('P4 repeatable progress rewards', () => {
  it('does not re-award goal completion or daily all-goal bonuses on toggle', async () => {
    const added = await post('/api/achievers/goals', aliceToken, {
      action: 'add',
      title: 'P4 one-time goal',
      timeframe: 'daily',
      category: 'study',
    });
    const goal = added.body.profile.goals.find((entry: any) => entry.title === 'P4 one-time goal');

    const first = await post('/api/achievers/goals', aliceToken, { action: 'toggle', id: goal.id });
    const xpAfterFirst = first.body.profile.xp;

    const off = await post('/api/achievers/goals', aliceToken, { action: 'toggle', id: goal.id });
    expect(off.status).toBe(200);
    expect(off.body.profile.xp).toBe(xpAfterFirst);

    const onAgain = await post('/api/achievers/goals', aliceToken, { action: 'toggle', id: goal.id });
    expect(onAgain.status).toBe(200);
    expect(onAgain.body.profile.xp).toBe(xpAfterFirst);
  });

  it('rejects flashcard reviews before the server-scheduled due date', async () => {
    const profile = Database.getAchieversProfile(aliceId)!;
    const card = profile.flashcards[0];
    card.nextReviewAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    Database.saveAchieversProfile(profile);

    const review = await post('/api/achievers/flashcards', aliceToken, {
      action: 'review',
      id: card.id,
      quality: 5,
    });
    expect(review.status).toBe(400);
  });

  it('caps workout calories used for reward calculations', async () => {
    const before = await post('/api/achievers/workout-log', aliceToken, {
      title: 'Forged workout',
      caloriesBurned: 999999999,
    });
    expect(before.status).toBe(200);
    expect(before.body.profile.workoutLogs[0].caloriesBurned).toBeLessThanOrEqual(2000);
  });

  it('limits mini-game currency rewards to one per game per day', async () => {
    const first = await post('/api/achievers/minigame-reward', aliceToken, {
      game: 'sniper',
      score: 200,
    });
    expect(first.status).toBe(200);
    const xpAfterFirst = first.body.profile.xp;

    const replay = await post('/api/achievers/minigame-reward', aliceToken, {
      game: 'sniper',
      score: 200,
    });
    expect(replay.status).toBe(200);
    expect(replay.body.profile.xp).toBe(xpAfterFirst);
    expect(replay.body.profile.miniGamePbs.sniper).toBe(200);
  });

  it('ignores forged daily chest and reward payloads', async () => {
    const profile = Database.getAchieversProfile(bobId)!;
    profile.dailyChestClaimedDate = null;
    Database.saveAchieversProfile(profile);

    const first = await post('/api/achievers/daily-chest', bobToken, {
      xpReward: 999999,
      goldReward: 999999,
    });
    expect(first.status).toBe(200);
    expect(first.body.profile.xp).toBeLessThan(1000);
    expect(first.body.profile.gold).toBeLessThan(1000);

    const replay = await post('/api/achievers/daily-chest', bobToken, {});
    expect(replay.status).toBe(400);
  });
});
