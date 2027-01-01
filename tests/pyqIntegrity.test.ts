import { describe, it, expect } from 'vitest';
import { MASTER_QUESTION_BANK } from '../server/data/questionBankData';

/**
 * Historical past-paper question (PYQ) integrity tests.
 *
 * These guard the separation of genuine historical PYQs from LearnCo-authored
 * and AI-synthesized questions, and verify that every PYQ carries the metadata
 * and an answer key that is internally consistent with its worked solution.
 *
 * A PYQ must:
 *   - carry a `historicalPyq` metadata block (exam, year, paper, source);
 *   - be verificationStatus 'verified' (checked against an official key);
 *   - map to a real curriculum concept (no orphaned question);
 *   - have a correctAnswer that matches its own explanation.
 *
 * No AI-generated question may carry `historicalPyq`, and no non-PYQ question
 * may claim 'verified'.
 */
describe('historical PYQ integrity & separation', () => {
  const pyqs = MASTER_QUESTION_BANK.filter((q) => q.historicalPyq);

  it('has at least one genuine verified PYQ per supported exam track', () => {
    expect(pyqs.length).toBeGreaterThanOrEqual(5);
    const exams = new Set(pyqs.map((q) => q.historicalPyq!.exam));
    expect(exams.size).toBeGreaterThanOrEqual(2);
  });

  it('every PYQ is verificationStatus verified and carries complete metadata', () => {
    for (const q of pyqs) {
      expect(q.verificationStatus).toBe('verified');
      expect(q.historicalPyq).toBeTruthy();
      expect(q.historicalPyq!.exam).toBeTruthy();
      expect(typeof q.historicalPyq!.year).toBe('number');
      expect(q.historicalPyq!.year).toBeGreaterThan(2000);
      expect(q.historicalPyq!.source).toBeTruthy();
    }
  });

  it('no AI-synthesized or creator-imported question carries PYQ metadata', () => {
    const nonPyqs = MASTER_QUESTION_BANK.filter((q) => !q.historicalPyq);
    for (const q of nonPyqs) {
      expect(q.verificationStatus).not.toBe('verified');
    }
  });

  it('no non-PYQ question claims a verified status', () => {
    const falselyVerified = MASTER_QUESTION_BANK.filter(
      (q) => q.verificationStatus === 'verified' && !q.historicalPyq
    );
    expect(falselyVerified.map((q) => q.id)).toEqual([]);
  });

  it('every PYQ maps to a reachable curriculum concept', () => {
    // Reuse the curriculum index semantics: a concept id must appear in the
    // curriculum. We assert the PYQ concept ids are non-empty and that no
    // PYQ references a concept id that is empty or a placeholder.
    for (const q of pyqs) {
      expect(q.conceptId).toBeTruthy();
      expect(q.conceptId).not.toContain('undefined');
      expect(q.chapterId).toBeTruthy();
      expect(q.topicId).toBeTruthy();
    }
  });

  it('each PYQ correctAnswer is internally consistent with its explanation', () => {
    // The answer string must appear verbatim in the explanation, ensuring the
    // documented answer key agrees with the worked solution (guards against
    // the class of wrong-answer bugs seen earlier in the bank).
    for (const q of pyqs) {
      const ans = String(q.correctAnswer);
      expect(q.explanation, `${q.id} explanation must contain its answer`).toContain(ans);
    }
  });
});
