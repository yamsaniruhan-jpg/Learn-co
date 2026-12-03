import { beforeAll, describe, expect, it, vi } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import type { Express } from 'express';

vi.mock('../server/services/firebaseAdmin', () => ({ adminAuth: null, adminDb: null }));

let app: Express;
let Database: typeof import('../server/db').Database;
let mentorToken: string;
let mentorUserId: string;
let mentorProfileId: string;
let learnerToken: string;
let learnerId: string;
let outsiderToken: string;
let relationshipId: string;

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
const api = (method: 'get' | 'post' | 'patch', path: string, token: string, body?: any) => {
  const req = request(app)[method](path).set(auth(token));
  return body === undefined ? req : req.send(body);
};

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
  process.env.LEARNCO_DB_FILE = join(mkdtempSync(join(tmpdir(), 'learnco-p3-')), 'db.json');
  app = await (await import('../server')).createApp();
  Database = (await import('../server/db')).Database;

  const mentor = await signup('p3-mentor');
  mentorToken = mentor.token;
  mentorUserId = mentor.user.id;

  const learner = await signup('p3-learner');
  learnerToken = learner.token;
  learnerId = learner.user.id;

  const outsider = await signup('p3-outsider');
  outsiderToken = outsider.token;

  Database.getProfile(mentorUserId)!.role = 'educator';
  const mentorProfile = Database.createOrUpdateMentorProfile(mentorUserId, {
    name: 'P3 Mentor',
    email: mentor.user.email,
  });
  mentorProfileId = mentorProfile.id;

  const created = Database.createMentorshipRequest(learnerId, {
    mentorId: mentorProfileId,
    subjectId: 'math',
    goalDescription: 'Master calculus from first principles',
    initialMessage: 'Please mentor me',
    learnerEmail: learner.user.email,
  });
  const accepted = Database.respondMentorshipRequest(
    mentorUserId,
    created.request.id,
    'ACCEPT',
    'Welcome'
  );
  expect(accepted.relationship).toBeTruthy();
  relationshipId = accepted.relationship!.id;
});

describe('P3 mentorship integrity', () => {
  it('does not let outsiders mutate mentorship message read state', async () => {
    const message = await api(
      'post',
      `/api/mentorship/relationships/${relationshipId}/messages`,
      learnerToken,
      { content: 'Private message for mentor' }
    );
    expect(message.status).toBe(201);
    expect(message.body.message.isRead).toBe(false);

    const before = await api(
      'get',
      `/api/mentorship/relationships/${relationshipId}/messages`,
      mentorToken
    );
    expect(before.body.messages.some((m: any) => !m.isRead)).toBe(true);

    const outsiderRead = await api(
      'post',
      `/api/mentorship/relationships/${relationshipId}/messages/read`,
      outsiderToken,
      {}
    );
    expect(outsiderRead.status).toBe(200);
    expect(outsiderRead.body.updated).toBe(false);

    const after = await api(
      'get',
      `/api/mentorship/relationships/${relationshipId}/messages`,
      mentorToken
    );
    expect(after.body.messages.some((m: any) => !m.isRead)).toBe(true);

    const mentorRead = await api(
      'post',
      `/api/mentorship/relationships/${relationshipId}/messages/read`,
      mentorToken,
      {}
    );
    expect(mentorRead.status).toBe(200);
    expect(mentorRead.body.updated).toBe(true);
  });

  it('withholds mentor-facing learner insights when privacy sharing is disabled', async () => {
    const createdGoal = await api(
      'post',
      `/api/mentorship/relationships/${relationshipId}/goals`,
      mentorToken,
      {
        title: 'Private goal',
        description: 'Should disappear from mentor insights',
        targetDate: '2027-01-01',
      }
    );
    expect(createdGoal.status).toBe(201);

    const before = await api(
      'get',
      `/api/mentorship/relationships/${relationshipId}/insights`,
      mentorToken
    );
    expect(before.status).toBe(200);
    expect(before.body.insights.targetExam).not.toBe('');
    expect(Array.isArray(before.body.insights.activeGoals)).toBe(true);

    const privacy = await api(
      'patch',
      `/api/mentorship/relationships/${relationshipId}/privacy`,
      learnerToken,
      {
        shareMasteryProgress: false,
        sharePracticeActivity: false,
        shareMistakesAndMisconceptions: false,
        shareActiveGoals: false,
      }
    );
    expect(privacy.status).toBe(200);

    const after = await api(
      'get',
      `/api/mentorship/relationships/${relationshipId}/insights`,
      mentorToken
    );
    expect(after.status).toBe(200);
    expect(after.body.insights.targetExam).toBe('');
    expect(after.body.insights.targetScore).toBe('');
    expect(after.body.insights.studyTimeThisWeek).toBe(0);
    expect(after.body.insights.currentStreak).toBe(0);
    expect(after.body.insights.masteryHighlights).toBeUndefined();
    expect(after.body.insights.practiceActivity).toBeUndefined();
    expect(after.body.insights.mistakeDiagnostics).toBeUndefined();
    expect(after.body.insights.activeGoals).toBeUndefined();

    // The learner can still read their own insights.
    const learnerView = await api(
      'get',
      `/api/mentorship/relationships/${relationshipId}/insights`,
      learnerToken
    );
    expect(learnerView.status).toBe(200);
    expect(learnerView.body.insights.targetExam).not.toBe('');
    expect(Array.isArray(learnerView.body.insights.activeGoals)).toBe(true);
  });

  it('keeps relationship-scoped resources isolated from non-participants', async () => {
    for (const path of [
      `/api/mentorship/relationships/${relationshipId}/messages`,
      `/api/mentorship/relationships/${relationshipId}/goals`,
      `/api/mentorship/relationships/${relationshipId}/tasks`,
      `/api/mentorship/relationships/${relationshipId}/insights`,
    ]) {
      const res = await api('get', path, outsiderToken);
      const payload = res.body.messages ?? res.body.goals ?? res.body.tasks ?? res.body.insights;
      if (payload === undefined) {
        expect(res.status).toBe(404);
      } else {
        expect(res.status).toBe(200);
        expect(payload).toEqual([]);
      }
    }

    const read = await api(
      'post',
      `/api/mentorship/relationships/${relationshipId}/messages/read`,
      outsiderToken,
      {}
    );
    expect(read.body.updated).toBe(false);
  });
});
