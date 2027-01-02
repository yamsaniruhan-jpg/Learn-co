import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const rules = readFileSync('firestore.rules', 'utf8');

describe('Firestore study-room poll authorization policy', () => {
  it('limits non-host poll changes to the authenticated participant vote key', () => {
    expect(rules).toMatch(/function isParticipantPollVoteUpdate\(previousPoll, nextPoll, uid\)/);
    expect(rules).toMatch(/nextPoll\.votes\.diff\(previousPoll\.votes\)\.affectedKeys\(\)\.hasOnly\(\[uid\]\)/);
    expect(rules).toMatch(/!request\.resource\.data\.diff\(resource\.data\)\.affectedKeys\(\)\.hasAny\(\['activePoll'\]\)\s*\|\|\s*isParticipantPollVoteUpdate\(resource\.data\.activePoll, request\.resource\.data\.activePoll, request\.auth\.uid\)/);
  });

  it('keeps poll prompt, options and creator metadata immutable to participants', () => {
    for (const field of ['id', 'question', 'options', 'createdBy', 'createdAt']) {
      expect(rules).toContain(`previousPoll.${field} == nextPoll.${field}`);
    }
  });

  it('preserves host control of poll creation and full poll edits', () => {
    expect(rules).toMatch(/resource\.data\.hostUid == request\.auth\.uid && request\.resource\.data\.diff\(resource\.data\)\.affectedKeys\(\)\.hasOnly\(\['title', 'topic', 'color', 'timer', 'activePoll', 'updatedAt'\]\)/);
  });
});
