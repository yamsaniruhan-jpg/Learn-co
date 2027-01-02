import { describe, expect, test } from 'vitest';
import {
  JEE_MAIN_2027_MATHEMATICS_SCOPE,
  MATHEMATICS_OLYMPIAD_SCOPE_NOTE,
} from '../src/data/curricula/mathematicsOfficialScope';
import { JEE_MAIN_2027_MATHEMATICS_COVERAGE_AUDIT, JEE_MAIN_2027_MATHEMATICS_COVERAGE_NOTE } from '../src/data/curricula/mathematicsJeeMainCoverageAudit';
import { CURRICULUM_DATA } from '../src/data/curriculumData';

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

  test('links all official JEE Main units to real concepts and lists unresolved coverage gaps', () => {
    const conceptIds = new Set(CURRICULUM_DATA.filter((subject) => subject.id === 'math')
      .flatMap((subject) => subject.chapters)
      .flatMap((chapter) => chapter.topics)
      .flatMap((topic) => topic.subtopics)
      .flatMap((subtopic) => subtopic.concepts.map((concept) => concept.id)));
    expect(JEE_MAIN_2027_MATHEMATICS_COVERAGE_AUDIT).toHaveLength(14);
    expect(new Set(JEE_MAIN_2027_MATHEMATICS_COVERAGE_AUDIT.map((unit) => unit.unitId)).size).toBe(14);
    for (const link of JEE_MAIN_2027_MATHEMATICS_COVERAGE_AUDIT) {
      expect(JEE_MAIN_2027_MATHEMATICS_SCOPE.units.some((unit) => unit.id === link.unitId)).toBe(true);
      expect(link.mappedConceptIds.length).toBeGreaterThan(0);
      expect(link.mappedConceptIds.every((id) => conceptIds.has(id)), link.unitId).toBe(true);
      expect(link.knownGaps.length).toBeGreaterThan(0);
      expect(link.status).toBe('partial');
    }
    expect(JEE_MAIN_2027_MATHEMATICS_COVERAGE_NOTE).toContain('remains marked partial');
  });

  test('distinguishes LearnCo Olympiad taxonomy from an official exhaustive syllabus', () => {
    expect(MATHEMATICS_OLYMPIAD_SCOPE_NOTE.authority).toContain('Homi Bhabha');
    expect(MATHEMATICS_OLYMPIAD_SCOPE_NOTE.learningDomains.length).toBeGreaterThanOrEqual(6);
    expect(MATHEMATICS_OLYMPIAD_SCOPE_NOTE.verificationNote).toContain('not a verbatim');
  });
});
