import { describe, expect, test } from 'bun:test';
import { MATHEMATICS_COMPLETION } from '../src/data/curricula/mathematicsCompletion';

describe('Mathematics curriculum completion', () => {
  test('adds a single consolidated Mathematics chapter with unique concept IDs', () => {
    expect(MATHEMATICS_COMPLETION).toHaveLength(1);
    const addition = MATHEMATICS_COMPLETION[0];
    expect(addition.subjectId).toBe('math');
    expect(addition.newChapter?.id).toBe('math-ch-completion-core');
    const concepts = addition.topics?.flatMap(topic => topic.subtopics.flatMap(subtopic => subtopic.concepts)) ?? [];
    expect(concepts.length).toBeGreaterThanOrEqual(15);
    expect(new Set(concepts.map(concept => concept.id)).size).toBe(concepts.length);
  });

  test('every authored concept has theory, a worked solution, a pitfall and a valid diagnostic', () => {
    const concepts = MATHEMATICS_COMPLETION.flatMap(chapter => chapter.topics ?? [])
      .flatMap(topic => topic.subtopics.flatMap(subtopic => subtopic.concepts));
    for (const concept of concepts) {
      expect(concept.formalDefinition.length).toBeGreaterThan(30);
      expect(concept.intuitiveExplanation.length).toBeGreaterThan(20);
      expect(concept.keyFormulas.length).toBeGreaterThan(0);
      expect(concept.workedExamples.length).toBeGreaterThan(0);
      expect(concept.workedExamples[0].stepByStepSolution.length).toBeGreaterThan(1);
      expect(concept.workedExamples[0].finalAnswer.length).toBeGreaterThan(0);
      expect(concept.commonPitfalls.length).toBeGreaterThan(0);
      expect(concept.miniCheckQuestion).toBeDefined();
      expect(concept.miniCheckQuestion!.options.length).toBeGreaterThanOrEqual(2);
      expect(concept.miniCheckQuestion!.correctIndex).toBeGreaterThanOrEqual(0);
      expect(concept.miniCheckQuestion!.correctIndex).toBeLessThan(concept.miniCheckQuestion!.options.length);
    }
  });

  test('does not label authored practice as official past-paper questions', () => {
    const concepts = MATHEMATICS_COMPLETION.flatMap(chapter => chapter.topics ?? [])
      .flatMap(topic => topic.subtopics.flatMap(subtopic => subtopic.concepts));
    expect(concepts.every(concept => !('officialProvenance' in concept))).toBe(true);
  });
});
