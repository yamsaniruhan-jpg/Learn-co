import { beforeAll, describe, expect, it, vi } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import type { Express } from 'express';

vi.mock('../server/services/firebaseAdmin', () => ({ adminAuth: null, adminDb: null }));

let app: Express;
let Database: typeof import('../server/db').Database;

let studentToken: string;
let studentId: string;
let mentorToken: string;
let mentorUserId: string;
let mentorProfileId: string;
let learnerToken: string;
let learnerId: string;
let relationshipId: string;
let requestId: string;

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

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
  process.env.LEARNCO_DB_FILE = join(mkdtempSync(join(tmpdir(), 'learnco-p2-')), 'db.json');
  app = await (await import('../server')).createApp();
  Database = (await import('../server/db')).Database;

  const student = await signup('p2-outsider');
  studentToken = student.token;
  studentId = student.user.id;

  const mentor = await signup('p2-mentor');
  mentorToken = mentor.token;
  mentorUserId = mentor.user.id;

  const learner = await signup('p2-learner');
  learnerToken = learner.token;
  learnerId = learner.user.id;

  // Create an approved mentor profile and an accepted mentorship relationship.
  Database.getProfile(mentorUserId)!.role = 'educator';
  const mentorProfile = Database.createOrUpdateMentorProfile(mentorUserId, {
    name: 'P2 Mentor',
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
  requestId = created.request.id;
  const accepted = Database.respondMentorshipRequest(mentorUserId, requestId, 'ACCEPT', 'Welcome');
  expect(accepted.relationship).toBeTruthy();
  relationshipId = accepted.relationship!.id;
});

describe('P2 mentorship authorization and privacy', () => {
  it('uses the server-owned mentor profile mapping for mentee analytics', async () => {
    const mentorView = await request(app)
      .get(`/api/mentorship/relationships/${relationshipId}/mentee-analytics`)
      .set(auth(mentorToken));
    expect(mentorView.status).toBe(200);
    expect(mentorView.body.data.menteeId).toBe(learnerId);

    const learnerView = await request(app)
      .get(`/api/mentorship/relationships/${relationshipId}/mentee-analytics`)
      .set(auth(learnerToken));
    expect(learnerView.status).toBe(200);

    const outsiderView = await request(app)
      .get(`/api/mentorship/relationships/${relationshipId}/mentee-analytics`)
      .set(auth(studentToken));
    expect(outsiderView.status).toBe(404);
  });

  it('enforces learner privacy switches on mentee analytics', async () => {
    const privacy = await request(app)
      .patch(`/api/mentorship/relationships/${relationshipId}/privacy`)
      .set(auth(learnerToken))
      .send({
        shareMasteryProgress: false,
        sharePracticeActivity: false,
        shareMistakesAndMisconceptions: false,
        shareActiveGoals: false,
      });
    expect(privacy.status).toBe(200);

    const mentorView = await request(app)
      .get(`/api/mentorship/relationships/${relationshipId}/mentee-analytics`)
      .set(auth(mentorToken));
    expect(mentorView.status).toBe(200);
    expect(mentorView.body.data.privacy.shareMasteryProgress).toBe(false);
    expect(mentorView.body.data.masteryMatrix).toEqual([]);
    expect(mentorView.body.data.criticalGaps).toEqual([]);
    expect(mentorView.body.data.examReadiness).toBeNull();
    expect(mentorView.body.data.practiceActivity).toBeNull();

    const restored = await request(app)
      .patch(`/api/mentorship/relationships/${relationshipId}/privacy`)
      .set(auth(learnerToken))
      .send({ shareMasteryProgress: true, sharePracticeActivity: true });
    expect(restored.status).toBe(200);

    const restoredView = await request(app)
      .get(`/api/mentorship/relationships/${relationshipId}/mentee-analytics`)
      .set(auth(mentorToken));
    expect(restoredView.status).toBe(200);
    expect(restoredView.body.data.examReadiness).not.toBeNull();
  });

  it('ignores unknown or non-boolean privacy fields', async () => {
    const res = await request(app)
      .patch(`/api/mentorship/relationships/${relationshipId}/privacy`)
      .set(auth(learnerToken))
      .send({
        shareMasteryProgress: 'yes',
        sharePracticeActivity: false,
        isPublic: true,
        role: 'admin',
      });
    expect(res.status).toBe(200);
    expect(res.body.privacySettings.isPublic).toBeUndefined();
    expect(res.body.privacySettings.role).toBeUndefined();
    expect(res.body.privacySettings.shareMasteryProgress).toBe(true);
    expect(res.body.privacySettings.sharePracticeActivity).toBe(false);
  });

  it('redacts private mentor notes from learner session responses', async () => {
    const created = await request(app)
      .post('/api/mentorship/sessions')
      .set(auth(learnerToken))
      .send({
        mentorshipId: relationshipId,
        title: 'Private notes session',
        scheduledDate: '2027-02-01',
        startTime: '11:00',
        privateMentorNotes: 'injected by learner',
      });
    expect(created.status).toBe(201);
    expect(created.body.session.privateMentorNotes).toBe('');
    const sessionId = created.body.session.id;

    const mentorUpdate = await request(app)
      .patch(`/api/mentorship/sessions/${sessionId}`)
      .set(auth(mentorToken))
      .send({ privateMentorNotes: 'Mentor-only observation' });
    expect(mentorUpdate.status).toBe(200);
    expect(mentorUpdate.body.session.privateMentorNotes).toBe('Mentor-only observation');

    const learnerUpdate = await request(app)
      .patch(`/api/mentorship/sessions/${sessionId}`)
      .set(auth(learnerToken))
      .send({ privateMentorNotes: 'learner overwrite attempt' });
    expect(learnerUpdate.status).toBe(200);
    expect(learnerUpdate.body.session.privateMentorNotes).toBe('');

    const learnerSessions = await request(app)
      .get('/api/mentorship/sessions')
      .set(auth(learnerToken));
    const learnerSession = learnerSessions.body.sessions.find((s: any) => s.id === sessionId);
    expect(learnerSession.privateMentorNotes).toBe('');

    const mentorSessions = await request(app)
      .get('/api/mentorship/sessions')
      .set(auth(mentorToken));
    const mentorSession = mentorSessions.body.sessions.find((s: any) => s.id === sessionId);
    expect(mentorSession.privateMentorNotes).toBe('Mentor-only observation');
  });

  it('only allows feedback between the two relationship participants', async () => {
    const outsider = await request(app)
      .post('/api/mentorship/feedback')
      .set(auth(studentToken))
      .send({
        mentorshipId: relationshipId,
        receiverId: mentorProfileId,
        overallRating: 1,
        feedbackText: 'Outsider feedback',
      });
    expect(outsider.status).toBe(403);

    const arbitraryReceiver = await request(app)
      .post('/api/mentorship/feedback')
      .set(auth(learnerToken))
      .send({
        mentorshipId: relationshipId,
        receiverId: 'nonexistent-user',
        overallRating: 5,
        feedbackText: 'Wrong receiver',
      });
    expect(arbitraryReceiver.status).toBe(403);

    const learnerToMentor = await request(app)
      .post('/api/mentorship/feedback')
      .set(auth(learnerToken))
      .send({
        mentorshipId: relationshipId,
        receiverId: mentorProfileId,
        overallRating: 5,
        feedbackText: 'Helpful mentor',
      });
    expect(learnerToMentor.status).toBe(201);
    expect(learnerToMentor.body.feedback.receiverId).toBe(mentorProfileId);

    const mentorToLearner = await request(app)
      .post('/api/mentorship/feedback')
      .set(auth(mentorToken))
      .send({
        mentorshipId: relationshipId,
        receiverId: learnerId,
        overallRating: 4,
        feedbackText: 'Good progress',
      });
    expect(mentorToLearner.status).toBe(201);
    expect(mentorToLearner.body.feedback.receiverId).toBe(learnerId);
  });

  it('does not allow ordinary users to forge privileged audit log entries', async () => {
    const res = await request(app)
      .post('/api/analytics/logs')
      .set(auth(studentToken))
      .send({
        category: 'AUTH',
        action: 'ADMIN_LOGIN',
        details: 'forged admin event',
        status: 'SUCCESS',
        metadata: { role: 'admin' },
      });
    expect(res.status).toBe(200);
    expect(res.body.log.userId).toBe(studentId);
    expect(res.body.log.category).toBe('SYSTEM');
    expect(res.body.log.status).toBe('INFO');
  });
});
