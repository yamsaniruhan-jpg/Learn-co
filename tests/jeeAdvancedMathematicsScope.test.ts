import { describe, expect, test } from 'vitest';
import { JEE_ADVANCED_MATHEMATICS_SCOPE, JEE_ADVANCED_OFFICIAL_PAPER_REGISTER, MATHEMATICS_OFFICIAL_PAPER_ARCHIVE } from '../src/data/curricula/jeeAdvancedMathematicsScope';

describe('JEE Advanced Mathematics official scope reference', () => {
  test('covers the published syllabus domains and clearly identifies its cycle', () => {
    expect(JEE_ADVANCED_MATHEMATICS_SCOPE.status).toBe('latest-available-not-2027-confirmed');
    expect(JEE_ADVANCED_MATHEMATICS_SCOPE.cycle).toContain('2026');
    expect(JEE_ADVANCED_MATHEMATICS_SCOPE.units.length).toBeGreaterThanOrEqual(8);
    expect(new Set(JEE_ADVANCED_MATHEMATICS_SCOPE.units.map(unit => unit.id)).size).toBe(JEE_ADVANCED_MATHEMATICS_SCOPE.units.length);
    for (const unit of JEE_ADVANCED_MATHEMATICS_SCOPE.units) {
      expect(unit.areas.length).toBeGreaterThan(0);
    }
    expect(JEE_ADVANCED_MATHEMATICS_SCOPE.sourceUrl).toContain('jeeadv.ac.in');
    expect(JEE_ADVANCED_MATHEMATICS_SCOPE.note).toContain('when the organising institute publishes it');
  });

  test('records official paper archive without mislabelling unverified questions', () => {
    expect(MATHEMATICS_OFFICIAL_PAPER_ARCHIVE.yearsAvailableAtAudit).toEqual(Array.from({ length: 20 }, (_, index) => 2007 + index));
    expect(MATHEMATICS_OFFICIAL_PAPER_ARCHIVE.archiveUrl).toContain('jeeadv.ac.in');
    expect(MATHEMATICS_OFFICIAL_PAPER_ARCHIVE.note).toContain('not equivalent to question-level transcription or verification');
  });
});
