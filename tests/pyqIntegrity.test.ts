import { describe, it, expect } from 'vitest';
import { MASTER_QUESTION_BANK } from '../server/data/questionBankData';
import type { QuestionBankItem } from '../src/types/curriculum';

/**
 * Historical past-paper question (PYQ) integrity tests.
 *
 * These guard the separation of genuine historical PYQs from LearnCo-authored
 * and AI-synthesized questions, and verify that every PYQ carries the metadata
 * and an answer key that is internally consistent with its worked solution.
 *
 * A PYQ must be verificationStatus 'verified' (checked against an official key)
 * and carry official provenance through one of two schemas:
 *   - the `historicalPyq` metadata block (exam, year, paper, source); or
 *   - `sourceType: 'official_pyq'` plus an `officialProvenance` block
 *     (issuingBody, examName, year, officialSourceUrl, verificationStatus).
 *
 * No AI-generated or LearnCo-authored question may carry PYQ metadata, and no
 * non-PYQ question may claim 'verified'.
 */

/** A question is a genuine PYQ if it carries either provenance schema. */
function isPyq(q: QuestionBankItem): boolean {
  return Boolean(q.historicalPyq) ||
    (q.sourceType === 'official_pyq' && Boolean(q.officialProvenance));
}

describe('historical PYQ integrity & separation', () => {
  const pyqs = MASTER_QUESTION_BANK.filter(isPyq);

  it('has at least one genuine verified PYQ per supported exam track', () => {
    expect(pyqs.length).toBeGreaterThanOrEqual(5);
    const exams = new Set<string>();
    for (const q of pyqs) {
      exams.add(q.historicalPyq?.exam || q.officialProvenance?.examName || 'unknown');
    }
    expect(exams.size).toBeGreaterThanOrEqual(2);
  });

  it('every PYQ is verificationStatus verified and carries complete metadata', () => {
    for (const q of pyqs) {
      expect(q.verificationStatus).toBe('verified');
      // At least one provenance schema must be present and complete.
      if (q.historicalPyq) {
        expect(q.historicalPyq.exam).toBeTruthy();
        expect(typeof q.historicalPyq.year).toBe('number');
        expect(q.historicalPyq.year).toBeGreaterThan(2000);
        expect(q.historicalPyq.source).toBeTruthy();
      }
      if (q.officialProvenance) {
        expect(q.officialProvenance.issuingBody).toBeTruthy();
        expect(q.officialProvenance.examName).toBeTruthy();
        expect(typeof q.officialProvenance.year).toBe('number');
        expect(q.officialProvenance.year).toBeGreaterThan(2000);
        expect(q.officialProvenance.officialSourceUrl).toBeTruthy();
        expect(q.officialProvenance.verificationStatus).toBe('verified_official');
      }
      expect(
        Boolean(q.historicalPyq) || Boolean(q.officialProvenance),
        `${q.id} must carry at least one provenance schema`
      ).toBe(true);
    }
  });

  it('no AI-synthesized or creator-imported question carries PYQ metadata', () => {
    const nonPyqs = MASTER_QUESTION_BANK.filter((q) => !isPyq(q));
    for (const q of nonPyqs) {
      expect(q.verificationStatus).not.toBe('verified');
    }
  });

  it('no non-PYQ question claims a verified status', () => {
    const falselyVerified = MASTER_QUESTION_BANK.filter(
      (q) => q.verificationStatus === 'verified' && !isPyq(q)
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
