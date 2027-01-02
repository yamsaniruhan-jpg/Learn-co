import { describe, it, expect } from 'vitest';
import { MASTER_QUESTION_BANK } from '../server/data/questionBankData';

/**
 * Question-bank source/status honesty regression tests.
 *
 * The platform must never present AI-generated questions as verified
 * official content or as historical PYQs. This suite locks in the
 * separation between the three legitimate verification statuses:
 *   - 'verified'          : checked against an official answer key / source
 *   - 'creator_imported'  : authored or imported by the LearnCo editorial team
 *   - 'ai_synthesized'    : produced by the parameterized/concept generators
 *
 * As of the initial data build, no question in the bank has been verified
 * against an official historical exam source, so none may claim 'verified'.
 * If and when genuine, verified historical PYQs are added, this suite should
 * be extended to assert their source metadata rather than weakened.
 */
describe('question-bank source & verification labeling honesty', () => {
  it('uses only the three legitimate verification statuses', () => {
    const allowed = new Set(['verified', 'creator_imported', 'ai_synthesized']);
    for (const q of MASTER_QUESTION_BANK) {
      expect(allowed.has(q.verificationStatus)).toBe(true);
    }
  });

  it('never labels AI-generated generator output as verified', () => {
    // The parameterized / concept / multi-model generators produce
    // 'ai_synthesized' output. Their source prefixes must never carry
    // a 'verified' status.
    const generatorPrefixes = [
      'Learn.co Parameterized Topic Bank',
      'Learn.co Concept-Grounded Generator',
      'Learn.co Concept Facet Bank',
      'Learn.co Concept Diagnostic',
      'Learn.co Worked Example Bank',
      'Learn.co Multi-Model Generator',
    ];
    const violations: string[] = [];
    for (const q of MASTER_QUESTION_BANK) {
      if (generatorPrefixes.some((p) => q.source.startsWith(p)) && q.verificationStatus === 'verified') {
        violations.push(q.id);
      }
    }
    expect(violations).toEqual([]);
  });

  it('separates hand-authored LearnCo questions from AI-synthesized output', () => {
    // Hand-authored editorial questions carry a non-generator source and
    // must be labeled creator_imported, not verified or ai_synthesized.
    const handAuthoredPrefixes = [
      'Learn.co Interactive Bank',
      'Learn.co AP Calculus BC Bank',
      'Learn.co Physics Bank',
      'Learn.co CS Editorial',
      'Learn.co Chem Bank',
      'Learn.co Bio Bank',
      'Learn.co Advanced Bank',
      'Learn.co Editorial Benchmark',
      'Platform-Inspired Course Module',
      'Competitive Exam Practice',
    ];
    let handAuthoredCount = 0;
    for (const q of MASTER_QUESTION_BANK) {
      if (handAuthoredPrefixes.some((p) => q.source.includes(p))) {
        handAuthoredCount += 1;
        expect(q.verificationStatus).toBe('creator_imported');
      }
    }
    expect(handAuthoredCount).toBeGreaterThan(0);
  });

  it('does not claim a verified official PYQ without one present', () => {
    // No historical exam question in the current bank has been verified
    // against an official answer key. If 'verified' appears it must be
    // tied to an explicit official source, not a LearnCo-authored one.
    const verified = MASTER_QUESTION_BANK.filter((q) => q.verificationStatus === 'verified');
    for (const q of verified) {
      // A genuine verified PYQ should reference an official exam source
      // explicitly, not the LearnCo internal generator/authoring prefixes.
      const isInternal = /Learn\.co|Platform-Inspired|Competitive Exam Practice/i.test(q.source);
      expect(isInternal).toBe(false);
    }
  });
});
