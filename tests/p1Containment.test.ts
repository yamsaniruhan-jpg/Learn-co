import { beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import {
  aiTierLimiter,
  resetLocalAiQuotaForTests,
} from '../server/middleware/aiRateLimit';

vi.mock('../server/services/firebaseAdmin', () => ({ adminAuth: null, adminDb: null }));

let app: Express;
let attackerToken: string;
let victimToken: string;
let attackerId: string;
let victimId: string;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  app = await (await import('../server')).createApp();
  const signup = async (label: string) => {
    const res = await request(app).post('/api/auth/signup').send({
      email: `${label}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.test`,
      password: 'Password123!',
      fullName: label,
    });
    expect(res.status).toBe(201);
    return res.body;
  };
  const attacker = await signup('p1-attacker');
  const victim = await signup('p1-victim');
  attackerToken = attacker.token;
  victimToken = victim.token;
  attackerId = attacker.user.id;
  victimId = victim.user.id;
});

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

describe('P1 planner ownership isolation', () => {
  it('does not transfer goal or task ownership through client-supplied userId', async () => {
    const createdGoal = await request(app)
      .post('/api/planner/goals')
      .set(auth(attackerToken))
      .send({ title: 'Attacker goal', startDate: '2026-12-22', deadline: '2027-01-01', subjects: ['math'] });
    expect(createdGoal.status).toBe(201);
    const goalId = createdGoal.body.goal.id;
    expect(createdGoal.body.goal.userId).toBe(attackerId);

    const transferredGoal = await request(app)
      .patch(`/api/planner/goals/${goalId}`)
      .set(auth(attackerToken))
      .send({ userId: victimId, title: 'Transferred title' });
    expect(transferredGoal.status).toBe(200);
    expect(transferredGoal.body.goal.userId).toBe(attackerId);
    expect(transferredGoal.body.goal.id).toBe(goalId);

    const victimGoals = await request(app).get('/api/planner/goals').set(auth(victimToken));
    expect(victimGoals.body.goals.some((g: any) => g.id === goalId)).toBe(false);
    const attackerGoals = await request(app).get('/api/planner/goals').set(auth(attackerToken));
    expect(attackerGoals.body.goals.find((g: any) => g.id === goalId)?.title).toBe('Transferred title');

    const createdTask = await request(app)
      .post('/api/planner/tasks')
      .set(auth(attackerToken))
      .send({ title: 'Attacker task', scheduledDate: '2027-01-01', estimatedDurationMinutes: 30 });
    expect(createdTask.status).toBe(201);
    const taskId = createdTask.body.task.id;

    const transferredTask = await request(app)
      .patch(`/api/planner/tasks/${taskId}`)
      .set(auth(attackerToken))
      .send({ userId: victimId, title: 'Transferred task' });
    expect(transferredTask.status).toBe(200);
    expect(transferredTask.body.task.userId).toBe(attackerId);

    const victimTasks = await request(app).get('/api/planner/tasks').set(auth(victimToken));
    expect(victimTasks.body.tasks.some((t: any) => t.id === taskId)).toBe(false);
  });

  it('does not expose plan version history or rollback across users', async () => {
    const plan = await request(app)
      .post('/api/planner/plan')
      .set(auth(attackerToken))
      .send({ plan: { title: 'Private plan' }, tasks: [{ title: 'Private task' }] });
    expect(plan.status).toBe(201);
    const planId = plan.body.plan.id;

    const ownerVersions = await request(app)
      .get(`/api/planner/versions/${planId}`)
      .set(auth(attackerToken));
    expect(ownerVersions.status).toBe(200);
    expect(ownerVersions.body.versions.length).toBeGreaterThan(0);

    const attackerView = await request(app)
      .get(`/api/planner/versions/${planId}`)
      .set(auth(victimToken));
    expect(attackerView.body.versions).toEqual([]);

    const versionId = ownerVersions.body.versions[0].id;
    const attackerRollback = await request(app)
      .post(`/api/planner/versions/${planId}/rollback/${versionId}`)
      .set(auth(victimToken));
    expect(attackerRollback.status).toBe(404);
  });
});

describe('P1 AI quota fails closed without Firestore', () => {
  it('rejects the 11th free-tier request in the local window', async () => {
    resetLocalAiQuotaForTests();
    const makeReqRes = () => {
      const req: any = { method: 'POST', path: '/chat', user: { id: 'quota-user', subscription: 'free' } };
      const res: any = {
        statusCode: 200,
        body: null,
        headers: {} as Record<string, string>,
        status(code: number) { this.statusCode = code; return this; },
        json(payload: any) { this.body = payload; return this; },
        set(name: string, value: string) { this.headers[name] = value; return this; },
      };
      return { req, res };
    };

    const call = () => new Promise<{ status: number; body: any; next: boolean }>((resolve) => {
      const { req, res } = makeReqRes();
      void aiTierLimiter(req, res, () => resolve({ status: res.statusCode, body: res.body, next: true }))
        .then(() => {
          if (res.statusCode === 429) resolve({ status: 429, body: res.body, next: false });
        });
    });

    for (let i = 0; i < 10; i++) {
      const result = await call();
      expect(result.next).toBe(true);
    }
    const limited = await call();
    expect(limited.status).toBe(429);
    expect(limited.body.code).toBe('RATE_LIMIT_HOURLY');
  });
});

describe('P1 study-room identity', () => {
  it('ignores caller-supplied host peer ids and requires server-issued actor cookies', async () => {
    const host = request.agent(app);
    const attacker = request.agent(app);

    const created = await host.post('/api/study-rooms').send({
      title: 'Identity Room',
      topic: 'Security',
      visibility: 'private',
      roomCode: 'P1-ID-1',
      password: 'secret-pass',
      peerId: 'known-host',
    });
    expect(created.status).toBe(201);
    expect(created.body.actor.peerId).toBeTruthy();
    expect(created.body.actor.peerId).not.toBe('known-host');
    expect(created.body.room.isHost).toBe(true);

    const roomId = created.body.room.id;
    const hostActor = created.body.actor.peerId;

    // Supplying the host peer id does not grant access or deletion rights.
    const attackerRead = await attacker
      .get(`/api/study-rooms/${roomId}?peerId=${encodeURIComponent(hostActor)}`)
      .set('x-room-ticket', created.body.accessTicket);
    expect(attackerRead.status).toBe(403);

    const attackerDelete = await attacker
      .delete(`/api/study-rooms/${roomId}?peerId=${encodeURIComponent(hostActor)}`);
    expect(attackerDelete.status).toBe(403);

    // The real host can read and delete using only its server actor cookie.
    const hostRead = await host.get(`/api/study-rooms/${roomId}`);
    expect(hostRead.status).toBe(200);
    expect(hostRead.body.room.isLocked).toBe(false);
    const hostDelete = await host.delete(`/api/study-rooms/${roomId}`);
    expect(hostDelete.status).toBe(200);
  });

  it('rejects a forged guest actor cookie', async () => {
    const agent = request.agent(app);
    const actor = await agent.post('/api/study-rooms/actor');
    expect(actor.status).toBe(200);

    const forged = await request(app)
      .get('/api/study-rooms')
      .set('Cookie', 'learnco_room_actor=guest-00000000000000000000000000000000.deadbeef');
    expect(forged.status).toBe(200);
    // A forged cookie is ignored and replaced with a fresh server actor.
    expect(forged.body.actor.peerId).not.toBe('guest-00000000000000000000000000000000');
  });

  it('does not let a task or plan reference another user goal/plan', async () => {
    const victimPlan = await request(app)
      .post('/api/planner/plan')
      .set(auth(victimToken))
      .send({ plan: { title: 'Victim plan' }, tasks: [] });
    expect(victimPlan.status).toBe(201);
    const victimPlanId = victimPlan.body.plan.id;

    const victimGoal = await request(app)
      .post('/api/planner/goals')
      .set(auth(victimToken))
      .send({ title: 'Victim goal', startDate: '2026-12-22', deadline: '2027-01-01', subjects: ['math'] });
    expect(victimGoal.status).toBe(201);
    const victimGoalId = victimGoal.body.goal.id;

    const task = await request(app)
      .post('/api/planner/tasks')
      .set(auth(attackerToken))
      .send({ title: 'Cross refs', scheduledDate: '2026-12-23', estimatedDurationMinutes: 30, planId: victimPlanId, goalId: victimGoalId });
    expect(task.status).toBe(201);
    expect(task.body.task.planId).not.toBe(victimPlanId);
    expect(task.body.task.goalId).toBeUndefined();

    const plan = await request(app)
      .post('/api/planner/plan')
      .set(auth(attackerToken))
      .send({ plan: { title: 'Attacker plan', goalIds: [victimGoalId] }, tasks: [] });
    expect(plan.status).toBe(201);
    expect(plan.body.plan.goalIds).not.toContain(victimGoalId);

    // Updating a task with foreign keys also strips them.
    const updated = await request(app)
      .patch(`/api/planner/tasks/${task.body.task.id}`)
      .set(auth(attackerToken))
      .send({ planId: victimPlanId, goalId: victimGoalId });
    expect(updated.status).toBe(200);
    expect(updated.body.task.planId).not.toBe(victimPlanId);
    expect(updated.body.task.goalId).toBeUndefined();
  });
});

describe('planner targetDate propagation', () => {
  it('applies the requested target date to both the plan and generated goal', async () => {
    const created = await request(app).post('/api/auth/signup').send({
      email: `p1td-${Date.now()}@example.test`,
      password: 'Password123!',
      fullName: 'P1 Target Date',
    });
    expect(created.status).toBe(201);
    const token = created.body.token;

    const generated = await request(app)
      .post('/api/planner/generate-ai')
      .set(auth(token))
      .send({
        goal: 'Learn algebra basics',
        targetDate: '2027-03-31',
        hoursPerWeek: 5,
        subject: 'math',
      });
    expect(generated.status).toBe(200);
    expect(generated.body.plan.targetEndDate).toBe('2027-03-31');

    const applied = await request(app)
      .post('/api/planner/apply-generated')
      .set(auth(token))
      .send({ plan: generated.body.plan, generatedPlan: generated.body });
    expect(applied.status).toBe(201);
    expect(applied.body.plan.targetEndDate).toBe('2027-03-31');

    const active = await request(app).get('/api/planner/active').set(auth(token));
    expect(active.body.plan.targetEndDate).toBe('2027-03-31');
    expect(active.body.goals.some((g: any) => g.deadline === '2027-03-31')).toBe(true);
  });
});
