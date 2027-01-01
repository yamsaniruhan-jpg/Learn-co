import { describe, expect, test } from 'vitest';
import {
  JEE_MAIN_2027_MATHEMATICS_SCOPE,
  MATHEMATICS_OLYMPIAD_SCOPE_NOTE,
} from '../src/data/curricula/mathematicsOfficialScope';

describe('official Mathematics syllabus scope registry', () => {
  test('records all 14 NTA JEE Main 2027 Mathematics units with official provenance', () => {
    expect(JEE_MAIN_2027_MATHEMATICS_SCOPE.status).toBe('official-current');
    expect(JEE_MAIN_2027_MATHEMATICS_SCOPE.authority).toBe('National Testing Agency');
    expect(JEE_MAIN_2027_MATHEMATICS_SCOPE.units).toHaveLength(14);
    expect(new Set(JEE_MAIN_2027_MATHEMATICS_SCOPE.units.map(unit => unit.id)).size).toBe(14);
    for (const unit of JEE_MAIN_2027_MATHEMATICS_SCOPE.units) {
      expect(unit.title.length).toBeGreaterThan(3);
      expect(unit.coverageAreas.length).toBeGreaterThan(0);
    }
    expect(JEE_MAIN_2027_MATHEMATICS_SCOPE.sourceUrl).toContain('nta.gov.in');
  });

  test('distinguishes LearnCo Olympiad taxonomy from an official exhaustive syllabus', () => {
    expect(MATHEMATICS_OLYMPIAD_SCOPE_NOTE.authority).toContain('Homi Bhabha');
    expect(MATHEMATICS_OLYMPIAD_SCOPE_NOTE.learningDomains.length).toBeGreaterThanOrEqual(6);
    expect(MATHEMATICS_OLYMPIAD_SCOPE_NOTE.verificationNote).toContain('not a verbatim');
  });
});
