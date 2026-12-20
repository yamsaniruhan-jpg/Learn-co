// Run only against a disposable, local Firestore emulator. This is deliberately
// not part of the ordinary mocked Vitest suite and never uses a cloud project.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, query, setDoc, updateDoc } from 'firebase/firestore';

const address = process.env.FIRESTORE_EMULATOR_HOST || '';
const match = /^127\.0\.0\.1:([0-9]{1,5})$/.exec(address);
if (!match || Number(match[1]) < 1 || Number(match[1]) > 65535) {
  throw new Error('Set FIRESTORE_EMULATOR_HOST to a disposable local emulator at 127.0.0.1:<port>. Cloud hosts are not supported.');
}
// A unique demo-only project isolates the synthetic data from other emulator
// users. No clear/export/delete operation is run against an existing project.
const projectId = `demo-lc-${randomBytes(10).toString('hex')}`;
let env;
let alice;
let bob;
let anonymous;

before(async () => {
  env = await initializeTestEnvironment({
    projectId,
    firestore: { host: '127.0.0.1', port: Number(match[1]), rules: await readFile('firestore.rules', 'utf8') },
  });
  alice = env.authenticatedContext('alice').firestore();
  bob = env.authenticatedContext('bob').firestore();
  anonymous = env.unauthenticatedContext().firestore();
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'leaderboard', 'alice'), { userId: 'alice', displayName: 'Alice', xp: 1, level: 1 });
    await setDoc(doc(db, 'resources', 'sample-public'), { creatorId: 'alice', title: 'Synthetic public sample', isPublic: true });
    await setDoc(doc(db, 'resources', 'sample-private'), { creatorId: 'alice', title: 'Synthetic private sample', isPublic: false });
    await setDoc(doc(db, 'resources', 'sample-legacy'), { creatorId: 'alice', title: 'Legacy sample without visibility' });
    await setDoc(doc(db, 'study_rooms', 'private-room'), {
      id: 'private-room', title: 'Private room', topic: 'Study', color: 'indigo',
      visibility: 'private', roomCode: 'LC-AB1234', hostUid: 'alice', createdAt: new Date().toISOString(),
    });
    await setDoc(doc(db, 'study_rooms', 'private-room', 'members', 'bob'), {
      userId: 'bob', displayName: 'Bob', joinedAt: new Date().toISOString(),
    });
    await setDoc(doc(db, 'study_rooms', 'private-room', 'messages', 'from-alice'), {
      id: 'from-alice', roomId: 'private-room', senderUid: 'alice', user: 'Alice',
      text: 'Hello from host', visibility: 'private', createdAt: new Date().toISOString(),
    });
    await setDoc(doc(db, 'study_rooms', 'private-room', 'messages', 'from-bob'), {
      id: 'from-bob', roomId: 'private-room', senderUid: 'bob', user: 'Bob',
      text: 'Hello from member', visibility: 'private', createdAt: new Date().toISOString(),
    });
  });
});
after(async () => { if (env) await env.cleanup(); });

test('users can read their own private user document, not another user or anonymously', async () => {
  await assertSucceeds(setDoc(doc(alice, 'users', 'alice'), { displayName: 'Alice' }));
  await assertSucceeds(getDoc(doc(alice, 'users', 'alice')));
  await assertFails(getDoc(doc(bob, 'users', 'alice')));
  await assertFails(getDoc(doc(anonymous, 'users', 'alice')));
});

test('clients cannot set or change server-owned role or billing fields', async () => {
  await assertFails(setDoc(doc(bob, 'users', 'bob'), { displayName: 'Bob', role: 'admin' }));
  await assertFails(updateDoc(doc(alice, 'users', 'alice'), { subscription: 'premium' }));
  await assertSucceeds(updateDoc(doc(alice, 'users', 'alice'), { displayName: 'Alice updated' }));
});

test('leaderboard is publicly readable but cannot be client-written', async () => {
  await assertSucceeds(getDoc(doc(anonymous, 'leaderboard', 'alice')));
  await assertFails(setDoc(doc(alice, 'leaderboard', 'alice'), { userId: 'alice', displayName: 'Alice', xp: 999, level: 1 }));
});

test('unknown collections are denied by default', async () => {
  await assertFails(getDoc(doc(alice, 'unknown_collection', 'record')));
  await assertFails(setDoc(doc(alice, 'unknown_collection', 'record'), { value: 1 }));
});

test('creator resources are private by default and public only when explicitly published', async () => {
  await assertSucceeds(getDoc(doc(anonymous, 'resources', 'sample-public')));
  await assertFails(getDoc(doc(anonymous, 'resources', 'sample-private')));
  await assertFails(getDoc(doc(anonymous, 'resources', 'sample-legacy')));
  await assertSucceeds(getDoc(doc(alice, 'resources', 'sample-private')));
  await assertFails(getDoc(doc(bob, 'resources', 'sample-private')));
  await assertFails(getDoc(doc(anonymous, 'resources', 'sample-private')));
});

test('creator resource ownership cannot be reassigned by an update', async () => {
  await assertFails(updateDoc(doc(alice, 'resources', 'sample-private'), { creatorId: 'bob' }));
  await assertFails(updateDoc(doc(bob, 'resources', 'sample-private'), { isPublic: true }));
});

test('public profiles reject private fields and remain publicly readable without PII', async () => {
  await assertFails(setDoc(doc(alice, 'public_profiles', 'alice'), {
    userId: 'alice', displayName: 'Alice', email: 'synthetic@example.test',
  }));
  await assertSucceeds(setDoc(doc(alice, 'public_profiles', 'alice'), {
    userId: 'alice', displayName: 'Alice', bio: 'Synthetic learner profile', xp: 10, level: 1,
  }));
  const snapshot = await assertSucceeds(getDoc(doc(anonymous, 'public_profiles', 'alice')));
  assert.equal(snapshot.data().displayName, 'Alice');
  assert.equal('email' in snapshot.data(), false);
});


test('private study-room chat history is listable by the host and members only', async () => {
  const roomMessages = (db) => getDocs(query(collection(db, 'study_rooms', 'private-room', 'messages')));
  const hostMessages = await assertSucceeds(roomMessages(alice));
  assert.equal(hostMessages.size, 2);
  const memberMessages = await assertSucceeds(roomMessages(bob));
  assert.equal(memberMessages.size, 2);
  await assertFails(roomMessages(anonymous));
  const charlie = env.authenticatedContext('charlie').firestore();
  await assertFails(roomMessages(charlie));
});
