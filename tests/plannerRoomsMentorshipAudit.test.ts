import { beforeAll, describe, expect, it, vi } from 'vitest';
import http from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import WebSocket from 'ws';
import type { Express } from 'express';

vi.mock('../server/services/firebaseAdmin', () => ({ adminAuth: null, adminDb: null }));

let app: Express;
let Database: typeof import('../server/db').Database;
let studyRoomHub: typeof import('../server/services/studyRoomHub').studyRoomHub;

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

async function signup(label: string) {
  const res = await request(app).post('/api/auth/signup').send({
    email: `${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`,
    password: 'Password123!',
    fullName: label,
  });
  expect(res.status).toBe(201);
  return res.body as { token: string; user: { id: string; email: string } };
}

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.LEARNCO_DB_FILE = join(
    mkdtempSync(join(tmpdir(), 'learnco-planner-rooms-mentor-')),
    'db.json'
  );
  app = await (await import('../server')).createApp();
  Database = (await import('../server/db')).Database;
  studyRoomHub = (await import('../server/services/studyRoomHub')).studyRoomHub;
});

describe('Study Planner reliability, conflict engine, reminders & calendar sync', () => {
  it('validates goal date ordering, task time ordering, and schedule settings bounds', async () => {
    const { token } = await signup('planner-val');

    // Goal deadline before startDate -> 400 INVALID_GOAL
    const badGoal = await request(app)
      .post('/api/planner/goals')
      .set(auth(token))
      .send({
        title: 'Inverted Dates Goal',
        startDate: '2027-02-10',
        deadline: '2027-02-01',
        subjects: ['math'],
      });
    expect(badGoal.status).toBe(400);
    expect(badGoal.body.code).toBe('INVALID_GOAL');

    // Task scheduledEndTime <= scheduledStartTime -> 400 INVALID_TASK
    const badTask = await request(app)
      .post('/api/planner/tasks')
      .set(auth(token))
      .send({
        title: 'Inverted Time Block',
        scheduledDate: '2027-02-05',
        scheduledStartTime: '19:00',
        scheduledEndTime: '18:30',
        subjectId: 'math',
      });
    expect(badTask.status).toBe(400);
    expect(badTask.body.code).toBe('INVALID_TASK');

    // Task invalid subject -> 400 INVALID_TASK
    const badSubjectTask = await request(app)
      .post('/api/planner/tasks')
      .set(auth(token))
      .send({
        title: 'Unknown Subject',
        scheduledDate: '2027-02-05',
        subjectId: 'astrology',
      });
    expect(badSubjectTask.status).toBe(400);
    expect(badSubjectTask.body.code).toBe('INVALID_TASK');

    // Settings invalid window -> 400 INVALID_SETTINGS
    const badSettings = await request(app)
      .put('/api/planner/settings')
      .set(auth(token))
      .send({
        preferredStartTime: '20:00',
        preferredEndTime: '18:00',
      });
    expect(badSettings.status).toBe(400);
    expect(badSettings.body.code).toBe('INVALID_SETTINGS');

    // Settings invalid blackout range -> 400 INVALID_SETTINGS
    const badBlackout = await request(app)
      .put('/api/planner/settings')
      .set(auth(token))
      .send({
        unavailablePeriods: [{ id: 'b1', startDate: '2027-03-10', endDate: '2027-03-05' }],
      });
    expect(badBlackout.status).toBe(400);
    expect(badBlackout.body.code).toBe('INVALID_SETTINGS');
  });

  it('auto-links single active goal, reverts goal progress on task uncomplete, and tracks english/data_science analytics', async () => {
    const { token } = await signup('planner-goal-sync');

    const goalRes = await request(app)
      .post('/api/planner/goals')
      .set(auth(token))
      .send({
        title: 'Data Science & English Sprint',
        startDate: '2026-12-20',
        deadline: '2027-01-20',
        subjects: ['data_science', 'english'],
      });
    expect(goalRes.status).toBe(201);
    const goalId = goalRes.body.goal.id;

    // Create task without explicit goalId -> auto-linked to user's single active goal
    const taskRes = await request(app)
      .post('/api/planner/tasks')
      .set(auth(token))
      .send({
        title: 'Statistical Inference & Rhetoric',
        subjectId: 'data_science',
        scheduledDate: '2026-12-25',
        scheduledStartTime: '17:30',
        scheduledEndTime: '18:15',
        estimatedDurationMinutes: 45,
      });
    expect(taskRes.status).toBe(201);
    expect(taskRes.body.task.goalId).toBe(goalId);

    // Complete task -> goal reaches 100% and COMPLETED
    const doneRes = await request(app)
      .patch(`/api/planner/tasks/${taskRes.body.task.id}`)
      .set(auth(token))
      .send({ status: 'COMPLETED' });
    expect(doneRes.status).toBe(200);

    const goalsAfterDone = await request(app).get('/api/planner/goals').set(auth(token));
    const goalDone = goalsAfterDone.body.goals.find((g: any) => g.id === goalId);
    expect(goalDone.progressPercent).toBe(100);
    expect(goalDone.status).toBe('COMPLETED');

    // Uncomplete task -> manualProgress resets to 0 and goal reverts to ACTIVE (0%)
    const undoRes = await request(app)
      .patch(`/api/planner/tasks/${taskRes.body.task.id}`)
      .set(auth(token))
      .send({ status: 'NOT_STARTED' });
    expect(undoRes.status).toBe(200);
    expect(undoRes.body.task.manualProgress).toBe(0);

    const goalsAfterUndo = await request(app).get('/api/planner/goals').set(auth(token));
    const goalReverted = goalsAfterUndo.body.goals.find((g: any) => g.id === goalId);
    expect(goalReverted.progressPercent).toBe(0);
    expect(goalReverted.status).toBe('ACTIVE');

    // Analytics includes data_science and english
    const analyticsRes = await request(app).get('/api/planner/analytics').set(auth(token));
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.analytics.subjectBreakdown.data_science.tasksCount).toBe(1);
    expect(analyticsRes.body.analytics.subjectBreakdown.english).toBeDefined();
  });

  it('ignores completed tasks in conflict detection, flags blackout/deadline conflicts, and exports valid .ics', async () => {
    const { token } = await signup('planner-conflicts-ics');

    // Configure blackout period on 2027-01-10 and Mon-Fri only
    const settingsRes = await request(app)
      .put('/api/planner/settings')
      .set(auth(token))
      .send({
        availableDays: ['mon', 'tue', 'wed', 'thu', 'fri'],
        unavailablePeriods: [
          { id: 'exam-break', startDate: '2027-01-11', endDate: '2027-01-12', reason: 'Midterm' },
        ],
        reminderNotifications: true,
        reminderMinutesBefore: 20,
      });
    expect(settingsRes.status).toBe(200);

    const goalRes = await request(app)
      .post('/api/planner/goals')
      .set(auth(token))
      .send({
        title: 'Early January Goal',
        startDate: '2027-01-01',
        deadline: '2027-01-08',
        subjects: ['math'],
      });
    expect(goalRes.status).toBe(201);

    // Task scheduled during blackout AND after goal deadline
    const taskRes = await request(app)
      .post('/api/planner/tasks')
      .set(auth(token))
      .send({
        title: 'Blackout & Late Task',
        subjectId: 'math',
        scheduledDate: '2027-01-11',
        scheduledStartTime: '17:30',
        scheduledEndTime: '18:15',
        estimatedDurationMinutes: 45,
      });
    expect(taskRes.status).toBe(201);

    const conflictsBefore = await request(app).get('/api/planner/conflicts').set(auth(token));
    expect(conflictsBefore.status).toBe(200);
    const conflictTypes = conflictsBefore.body.conflicts.map((c: any) => c.conflictType);
    expect(conflictTypes).toContain('UNAVAILABLE_DAY');
    expect(conflictTypes).toContain('DEADLINE_IMPOSSIBLE');

    // Export .ics calendar feed
    const icsRes = await request(app).get('/api/planner/calendar.ics').set(auth(token));
    expect(icsRes.status).toBe(200);
    expect(icsRes.headers['content-type']).toContain('text/calendar');
    expect(icsRes.text).toContain('BEGIN:VCALENDAR');
    expect(icsRes.text).toContain('Blackout & Late Task');
    expect(icsRes.text).toContain('TRIGGER:-PT20M');

    // Completing the task clears its active conflicts
    await request(app)
      .patch(`/api/planner/tasks/${taskRes.body.task.id}`)
      .set(auth(token))
      .send({ status: 'COMPLETED' });
    const conflictsAfter = await request(app).get('/api/planner/conflicts').set(auth(token));
    expect(conflictsAfter.body.conflicts).toHaveLength(0);
  });
});

describe('Study Rooms capacity limits, multi-tab presence & host kick moderation', () => {
  it('enforces maxParticipants (ROOM_FULL), preserves multi-tab presence on single-tab close, and blocks kicked peers', async () => {
    studyRoomHub.resetForTests();
    const server = http.createServer(app);
    studyRoomHub.attachWebSocketServer(server);

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as { port: number }).port;
    const baseUrl = `http://127.0.0.1:${port}`;
    const wsUrl = `ws://127.0.0.1:${port}/ws/study-rooms`;

    const openActorAndCookies = async () => {
      const r = await fetch(`${baseUrl}/api/study-rooms/actor`, { method: 'POST' });
      const cookie = (r.headers.get('set-cookie') || '').split(';')[0];
      const body = await r.json();
      return { cookie, peerId: body.actor.peerId as string };
    };

    const connectWs = (cookie: string, name: string) =>
      new Promise<WebSocket>((resolve, reject) => {
        const ws = new WebSocket(`${wsUrl}?name=${encodeURIComponent(name)}`, {
          headers: { Cookie: cookie, Origin: baseUrl },
        });
        ws.once('open', () => resolve(ws));
        ws.once('error', reject);
      });

    try {
      const host = await openActorAndCookies();
      const guestB = await openActorAndCookies();
      const guestC = await openActorAndCookies();

      // Host creates a 2-person study room
      const createRes = await fetch(`${baseUrl}/api/study-rooms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: host.cookie, Origin: baseUrl },
        body: JSON.stringify({
          title: 'Two Scholar Pod',
          topic: 'Eigenvalues',
          maxParticipants: 2,
        }),
      });
      expect(createRes.status).toBe(201);
      const { room } = await createRes.json();
      expect(room.maxParticipants).toBe(2);

      // Host opens TWO tabs (wsHostTab1 & wsHostTab2) and Guest B opens one tab
      const wsHostTab1 = await connectWs(host.cookie, 'Host');
      const wsHostTab2 = await connectWs(host.cookie, 'Host');
      const wsGuestB = await connectWs(guestB.cookie, 'GuestB');
      const wsGuestC = await connectWs(guestC.cookie, 'GuestC');

      const guestCEvents: any[] = [];
      wsGuestC.on('message', (raw) => guestCEvents.push(JSON.parse(raw.toString())));
      const guestBEvents: any[] = [];
      wsGuestB.on('message', (raw) => guestBEvents.push(JSON.parse(raw.toString())));

      wsHostTab1.send(JSON.stringify({ type: 'room:join', roomId: room.id, displayName: 'Host' }));
      wsHostTab2.send(JSON.stringify({ type: 'room:join', roomId: room.id, displayName: 'Host' }));
      wsGuestB.send(JSON.stringify({ type: 'room:join', roomId: room.id, displayName: 'GuestB' }));
      await new Promise((r) => setTimeout(r, 80));

      // Closing Host Tab 1 MUST keep Host online because Tab 2 is still connected
      wsHostTab1.close();
      await new Promise((r) => setTimeout(r, 80));

      const snapMid = studyRoomHub.getRoom(room.id, host.peerId);
      expect(snapMid?.peerCount).toBe(2);
      expect(snapMid?.peers.some((p) => p.peerId === host.peerId)).toBe(true);

      // Third distinct participant GuestC tries to join -> rejected with ROOM_FULL
      wsGuestC.send(JSON.stringify({ type: 'room:join', roomId: room.id, displayName: 'GuestC' }));
      await new Promise((r) => setTimeout(r, 80));
      expect(guestCEvents.some((e) => e.type === 'room:error' && e.code === 'ROOM_FULL')).toBe(true);

      // HTTP GET /api/study-rooms/:id for GuestC also returns 409 ROOM_FULL
      const httpFullRes = await fetch(`${baseUrl}/api/study-rooms/${room.id}`, {
        headers: { Cookie: guestC.cookie },
      });
      expect(httpFullRes.status).toBe(409);

      // Host kicks GuestB via REST -> GuestB receives room:kicked and cannot rejoin or post messages
      const kickRes = await fetch(`${baseUrl}/api/study-rooms/${room.id}/kick`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: host.cookie, Origin: baseUrl },
        body: JSON.stringify({ targetPeerId: guestB.peerId }),
      });
      expect(kickRes.status).toBe(200);
      await new Promise((r) => setTimeout(r, 80));
      expect(guestBEvents.some((e) => e.type === 'room:kicked')).toBe(true);

      const postAfterKick = await fetch(`${baseUrl}/api/study-rooms/${room.id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: guestB.cookie, Origin: baseUrl },
        body: JSON.stringify({ text: 'Should be blocked' }),
      });
      expect(postAfterKick.status).toBe(403);

      wsHostTab2.close();
      wsGuestB.close();
      wsGuestC.close();
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});

describe('Mentorship lifecycle, session overlap protection, Planner task sync & rating integrity', () => {
  it('enforces mentor capacity, syncs activeMenteesCount, prevents session double-booking, mirrors tasks to Planner, and isolates mentor rating from mentor->learner feedback', async () => {
    const mentorAcc = await signup('mentor-audit');
    const learner1 = await signup('learner-one');
    const learner2 = await signup('learner-two');

    Database.getProfile(mentorAcc.user.id)!.role = 'educator';
    const mentorProfile = Database.createOrUpdateMentorProfile(mentorAcc.user.id, {
      name: 'Prof. Emmy Noether',
      headline: 'Abstract Algebra & Invariants',
      subjects: ['math'],
      maxMentees: 1,
      acceptingNewMentees: true,
    });
    Database.getDb().mentorProfiles[mentorProfile.id].isVerified = true;

    // Recommendations include available verified mentor
    const recBefore = await request(app)
      .get('/api/mentorship/recommendations')
      .set(auth(learner1.token));
    expect(recBefore.status).toBe(200);
    expect(recBefore.body.recommendations.some((r: any) => r.mentor.id === mentorProfile.id)).toBe(true);

    // Learner 1 requests mentorship and Mentor accepts
    const req1 = await request(app)
      .post('/api/mentorship/requests')
      .set(auth(learner1.token))
      .send({
        mentorId: mentorProfile.id,
        subjectId: 'math',
        goalDescription: 'Master ring homomorphisms',
        initialMessage: 'Ready to work weekly!',
        learnerEmail: learner1.user.email,
      });
    expect(req1.status).toBe(201);

    const accept1 = await request(app)
      .post(`/api/mentorship/requests/${req1.body.request.id}/respond`)
      .set(auth(mentorAcc.token))
      .send({ action: 'ACCEPT' });
    expect(accept1.status).toBe(200);
    const relId = accept1.body.relationship.id;

    // Welcome message uses mentor's userId so learner mark-as-read works cleanly
    const msgs = await request(app)
      .get(`/api/mentorship/relationships/${relId}/messages`)
      .set(auth(learner1.token));
    expect(msgs.body.messages[0].senderId).toBe(mentorAcc.user.id);

    // Mentor is now at capacity (1/1) -> Learner 2 request is rejected and mentor is filtered out of recommendations
    const recAtCap = await request(app)
      .get('/api/mentorship/recommendations')
      .set(auth(learner2.token));
    expect(recAtCap.body.recommendations.some((r: any) => r.mentor.id === mentorProfile.id)).toBe(false);

    const reqOverCap = await request(app)
      .post('/api/mentorship/requests')
      .set(auth(learner2.token))
      .send({
        mentorId: mentorProfile.id,
        subjectId: 'math',
        goalDescription: 'Over capacity attempt',
        initialMessage: 'Can I join?',
        learnerEmail: learner2.user.email,
      });
    expect(reqOverCap.status).toBe(400);

    // Schedule 1:1 session and verify overlapping session is blocked with 409 SESSION_CONFLICT
    const sess1 = await request(app)
      .post('/api/mentorship/sessions')
      .set(auth(mentorAcc.token))
      .send({
        mentorshipId: relId,
        title: 'Noetherian Rings Deep Dive',
        scheduledDate: '2027-01-15',
        startTime: '16:00',
        durationMinutes: 60,
      });
    expect(sess1.status).toBe(201);

    const overlappingSess = await request(app)
      .post('/api/mentorship/sessions')
      .set(auth(learner1.token))
      .send({
        mentorshipId: relId,
        title: 'Overlapping Slot',
        scheduledDate: '2027-01-15',
        startTime: '16:30',
        durationMinutes: 45,
      });
    expect(overlappingSess.status).toBe(409);
    expect(overlappingSess.body.code).toBe('SESSION_CONFLICT');

    // Mentor assigns a MentorshipTask -> automatically mirrored into Learner 1's Study Planner
    const mTaskRes = await request(app)
      .post(`/api/mentorship/relationships/${relId}/tasks`)
      .set(auth(mentorAcc.token))
      .send({
        title: 'Prove First Isomorphism Theorem',
        description: 'Write full kernel/image proof',
        dueDate: '2027-01-16',
        subjectId: 'math',
      });
    expect(mTaskRes.status).toBe(201);

    const learnerPlannerTasks = await request(app)
      .get('/api/planner/tasks')
      .set(auth(learner1.token));
    const mirrored = learnerPlannerTasks.body.tasks.find(
      (t: any) => t.mentorshipTaskId === mTaskRes.body.task.id
    );
    expect(mirrored).toBeDefined();
    expect(mirrored.taskType).toBe('MENTORSHIP_TASK');

    // Complete session -> increments mentor.sessionsCompleted
    const completeSess = await request(app)
      .patch(`/api/mentorship/sessions/${sess1.body.session.id}`)
      .set(auth(mentorAcc.token))
      .send({ status: 'COMPLETED' });
    expect(completeSess.status).toBe(200);
    expect(Database.getMentor(mentorProfile.id)?.sessionsCompleted).toBe(1);

    // Learner submits 5-star feedback for mentor -> mentor rating becomes 5, reviewCount = 1
    const learnerFb = await request(app)
      .post('/api/mentorship/feedback')
      .set(auth(learner1.token))
      .send({
        mentorshipId: relId,
        sessionId: sess1.body.session.id,
        receiverId: mentorProfile.id,
        overallRating: 5,
        feedbackText: 'Crystal-clear algebra intuition!',
      });
    expect(learnerFb.status).toBe(201);
    expect(Database.getMentor(mentorProfile.id)?.rating).toBe(5);
    expect(Database.getMentor(mentorProfile.id)?.reviewCount).toBe(1);

    // Duplicate feedback from same giver for same session -> 409 DUPLICATE_FEEDBACK
    const dupFb = await request(app)
      .post('/api/mentorship/feedback')
      .set(auth(learner1.token))
      .send({
        mentorshipId: relId,
        sessionId: sess1.body.session.id,
        receiverId: mentorProfile.id,
        overallRating: 4,
        feedbackText: 'Duplicate submission',
      });
    expect(dupFb.status).toBe(409);

    // Mentor submits 2-star feedback for learner -> MUST NOT corrupt mentor's own rating or reviewCount!
    const mentorFb = await request(app)
      .post('/api/mentorship/feedback')
      .set(auth(mentorAcc.token))
      .send({
        mentorshipId: relId,
        sessionId: sess1.body.session.id,
        receiverId: learner1.user.id,
        overallRating: 2,
        feedbackText: 'Needs more practice with ideal quotients.',
      });
    expect(mentorFb.status).toBe(201);
    expect(Database.getMentor(mentorProfile.id)?.rating).toBe(5);
    expect(Database.getMentor(mentorProfile.id)?.reviewCount).toBe(1);

    // Pausing mentorship decrements activeMenteesCount back to 0 so mentor has capacity again
    const pauseRes = await request(app)
      .patch(`/api/mentorship/relationships/${relId}/status`)
      .set(auth(mentorAcc.token))
      .send({ status: 'PAUSED' });
    expect(pauseRes.status).toBe(200);
    expect(Database.getMentor(mentorProfile.id)?.activeMenteesCount).toBe(0);
  });
});
