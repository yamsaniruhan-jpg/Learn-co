import { describe, it, expect } from 'vitest';
import { CURRICULUM_DATA } from '../src/data/curriculumData';
import {
  CURRICULUM_COVERAGE_REGISTER,
  getCoverageSummary,
  getChapterCoverage,
} from '../src/data/curriculumCoverage';

/**
 * Curriculum coverage-register integrity tests.
 *
 * The register must reconcile every curriculum chapter to a syllabus basis and
 * report real content coverage, so a chapter is never marked complete on a
 * title alone. These tests validate the register against the live curriculum
 * data (not hand-asserted copies).
 */
describe('curriculum coverage register integrity', () => {
  it('covers every chapter in the curriculum exactly once', () => {
    const curriculumChapterIds = new Set<string>();
    for (const subject of CURRICULUM_DATA) {
      for (const chapter of subject.chapters) {
        curriculumChapterIds.add(chapter.id);
      }
    }
    const registerChapterIds = new Set(CURRICULUM_COVERAGE_REGISTER.map((e) => e.chapterId));

    expect(registerChapterIds.size).toBe(curriculumChapterIds.size);
    for (const id of curriculumChapterIds) {
      expect(registerChapterIds.has(id), `chapter ${id} missing from register`).toBe(true);
    }
    for (const id of registerChapterIds) {
      expect(curriculumChapterIds.has(id), `register entry ${id} has no curriculum chapter`).toBe(true);
    }
  });

  it('uses only the allowed syllabus-basis and coverage-status values', () => {
    const validBasis = new Set(['confirmed_2027', 'prior_year', 'standard_reference']);
    const validStatus = new Set(['complete', 'in_progress']);
    for (const entry of CURRICULUM_COVERAGE_REGISTER) {
      expect(validBasis.has(entry.syllabusBasis)).toBe(true);
      expect(validStatus.has(entry.coverageStatus)).toBe(true);
    }
  });

  it('never marks a chapter complete when concepts have content gaps', () => {
    // A complete chapter must have concepts and zero gap concepts.
    for (const entry of CURRICULUM_COVERAGE_REGISTER) {
      if (entry.coverageStatus === 'complete') {
        expect(entry.conceptCount).toBeGreaterThan(0);
        expect(entry.gapConcepts).toBe(0);
        expect(entry.fullyPopulatedConcepts).toBe(entry.conceptCount);
      }
    }
  });

  it('records the honest syllabus basis (no fabricated confirmed-2027)', () => {
    const summary = getCoverageSummary();
    // 2027 syllabi for the Indian exams in scope are not yet confirmed from an
    // official published source, so confirmed_2027 chapters must be zero unless
    // a verified official 2027 syllabus has been reconciled.
    expect(summary.confirmed2027Chapters).toBe(0);
    expect(summary.priorYearChapters + summary.standardReferenceChapters).toBe(
      summary.totalChapters
    );
  });

  it('getChapterCoverage resolves by chapter id', () => {
    const first = CURRICULUM_DATA[0].chapters[0];
    const entry = getChapterCoverage(first.id);
    expect(entry).toBeTruthy();
    expect(entry!.chapterId).toBe(first.id);
    expect(entry!.subjectId).toBe(CURRICULUM_DATA[0].id);
  });

  it('reports consistent totals across the register and summary', () => {
    const summary = getCoverageSummary();
    expect(summary.totalChapters).toBe(CURRICULUM_COVERAGE_REGISTER.length);
    expect(summary.completeChapters + summary.inProgressChapters).toBe(summary.totalChapters);
    expect(summary.totalConcepts).toBe(
      CURRICULUM_COVERAGE_REGISTER.reduce((acc, e) => acc + e.conceptCount, 0)
    );
  });
});
