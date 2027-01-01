import { describe, expect, it } from 'vitest';
import { MATHEMATICS_COMPLETION } from '../src/data/curricula/mathematicsCompletion';
import { MATHEMATICS_SYLLABUS_GAPS } from '../src/data/curricula/mathematicsSyllabusGaps';
import { MATHEMATICS_ADVANCED_DEPTH } from '../src/data/curricula/mathematicsAdvancedDepth';
import { MATHEMATICS_OLYMPIAD_PROOF_DEPTH } from '../src/data/curricula/mathematicsOlympiadProofDepth';
import { MATHEMATICS_FOUNDATION_COMPLETION } from '../src/data/curricula/mathematicsFoundationCompletion';
import { VERIFIED_JEE_ADVANCED_MATHEMATICS_PYQS } from '../server/data/mathematicsOfficialPyqs';
import { QuestionSelectionEngine } from '../server/services/questionSelectionEngine';

describe('Mathematics verified PYQ and advanced-learning integration', () => {
  it('covers twelve previously thin JEE foundation areas with complete lesson structures', () => {
    const concepts = MATHEMATICS_FOUNDATION_COMPLETION.flatMap((chapter) => chapter.topics ?? [])
      .flatMap((topic) => topic.subtopics.flatMap((subtopic) => subtopic.concepts));
    expect(concepts).toHaveLength(12);
    expect(new Set(concepts.map((concept) => concept.id)).size).toBe(12);
    for (const concept of concepts) {
      expect(concept.formalDefinition.length).toBeGreaterThan(40);
      expect(concept.keyFormulas.length).toBeGreaterThan(0);
      expect(concept.workedExamples[0].stepByStepSolution.length).toBeGreaterThan(1);
      expect(concept.miniCheckQuestion?.correctIndex).toBeGreaterThanOrEqual(0);
    }
  });
  it('ships proof-first Olympiad lessons with explicit derivations and validity conditions', () => {
    const concepts = MATHEMATICS_OLYMPIAD_PROOF_DEPTH.flatMap((chapter) => chapter.topics ?? [])
      .flatMap((topic) => topic.subtopics.flatMap((subtopic) => subtopic.concepts));
    expect(concepts).toHaveLength(8);
    for (const concept of concepts) {
      expect(concept.formalDefinition.length).toBeGreaterThan(50);
      expect(concept.keyFormulas.length).toBeGreaterThan(0);
      expect(concept.derivationsOrProofs?.length).toBeGreaterThan(0);
      expect(concept.derivationsOrProofs?.[0].steps.length).toBeGreaterThan(2);
      expect(concept.derivationsOrProofs?.[0].validityConditions.length).toBeGreaterThan(0);
      expect(concept.workedExamples[0].stepByStepSolution.length).toBeGreaterThan(2);
      expect(concept.miniCheckQuestion?.correctIndex).toBeGreaterThanOrEqual(0);
    }
  });

  it('maps every verified PYQ to an authored Mathematics concept and official paper/key provenance', () => {
    const concepts = [
      ...MATHEMATICS_COMPLETION,
      ...MATHEMATICS_SYLLABUS_GAPS,
      ...MATHEMATICS_ADVANCED_DEPTH,
      ...MATHEMATICS_OLYMPIAD_PROOF_DEPTH,
      ...MATHEMATICS_FOUNDATION_COMPLETION,
    ].flatMap((chapter) => chapter.topics ?? [])
      .flatMap((topic) => topic.subtopics.flatMap((subtopic) => subtopic.concepts));
    const conceptIds = new Set(concepts.map((concept) => concept.id));
    expect(VERIFIED_JEE_ADVANCED_2026_MATHEMATICS_PYQS).toHaveLength(4);
    for (const question of VERIFIED_JEE_ADVANCED_2026_MATHEMATICS_PYQS) {
      expect(conceptIds.has(question.conceptId), question.id).toBe(true);
      expect(question.sourceType).toBe('official_pyq');
      expect(question.verificationStatus).toBe('verified');
      expect(question.officialProvenance?.verificationStatus).toBe('verified_official');
      expect([2024, 2025, 2026]).toContain(question.officialProvenance?.year);
      expect(question.officialProvenance?.officialSourceUrl).toContain('jeeadv.ac.in');
      expect(question.officialProvenance?.answerKeySourceUrl).toContain('jeeadv.ac.in');
      expect(question.stepByStepSolution.length).toBeGreaterThan(2);
      expect(question.hints.length).toBeGreaterThan(0);
    }
  });

  it('selects the registered JEE Advanced Mathematics PYQ through the real question-selection engine', () => {
    const selected = QuestionSelectionEngine.selectPracticeSession('math-pyq-integration', {
      subjectId: 'math', examTrack: 'jee_advanced', chapterId: 'math-ch-completion-advanced-depth',
      conceptId: 'math-advanced-derivative-extrema', questionCount: 5, timed: false,
    });
    expect(selected.some((question) => question.id === 'q-pyq-jeea-2026-p1-math-q1')).toBe(true);
    expect(selected.every((question) => question.subjectId === 'math')).toBe(true);
  });

  it('uses valid question IDs and subject/track scopes for all official Mathematics PYQs', () => {
    const ids = VERIFIED_JEE_ADVANCED_2026_MATHEMATICS_PYQS.map((question) => question.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(VERIFIED_JEE_ADVANCED_2026_MATHEMATICS_PYQS.every((question) =>
      question.subjectId === 'math' && question.examTracks.includes('jee_advanced')
    )).toBe(true);
    expect(VERIFIED_JEE_ADVANCED_2026_MATHEMATICS_PYQS.some((question) =>
      question.questionType === 'numerical' && question.correctAnswer === 206
    )).toBe(true);
  });
});
