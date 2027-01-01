import { describe, expect, test } from 'vitest';
import { COMPUTER_SCIENCE_COMPLETION } from '../src/data/curricula/computerScienceCompletion';

describe('Computer Science curriculum completion', () => {
  const addition = COMPUTER_SCIENCE_COMPLETION[0];
  const concepts = addition.topics?.flatMap(topic => topic.subtopics.flatMap(subtopic => subtopic.concepts)) ?? [];

  test('registers one coherent Computer Science chapter', () => {
    expect(COMPUTER_SCIENCE_COMPLETION).toHaveLength(1);
    expect(addition.subjectId).toBe('cs');
    expect(addition.newChapter?.id).toBe('cs-ch-completion-core');
    expect(concepts).toHaveLength(14);
    expect(new Set(concepts.map(item => item.id)).size).toBe(concepts.length);
  });

  test('each concept has instructional content and a valid diagnostic', () => {
    for (const item of concepts) {
      expect(item.formalDefinition.length).toBeGreaterThan(40);
      expect(item.intuitiveExplanation.length).toBeGreaterThan(20);
      expect(item.keyFormulas.length).toBeGreaterThan(0);
      expect(item.workedExamples.length).toBeGreaterThan(0);
      expect(item.workedExamples[0].stepByStepSolution.length).toBeGreaterThan(1);
      expect(item.workedExamples[0].finalAnswer.length).toBeGreaterThan(0);
      expect(item.commonPitfalls.length).toBeGreaterThan(0);
      expect(item.miniCheckQuestion.options.length).toBeGreaterThanOrEqual(2);
      expect(item.miniCheckQuestion.correctIndex).toBeGreaterThanOrEqual(0);
      expect(item.miniCheckQuestion.correctIndex).toBeLessThan(item.miniCheckQuestion.options.length);
    }
  });

  test('does not mislabel authored questions as official past-paper questions', () => {
    expect(concepts.every(item => !('officialProvenance' in item))).toBe(true);
  });
});
