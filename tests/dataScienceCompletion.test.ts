import { describe, expect, it } from 'vitest';
import { CURRICULUM_DATA } from '../src/data/curriculumData';

describe('Data Science completion curriculum', () => {
  const subject = CURRICULUM_DATA.find(item => item.id === 'data_science');
  const chapter = subject?.chapters.find(item => item.id === 'ds-ch-completion-foundations');
  const concepts = chapter?.topics.flatMap(topic => topic.subtopics.flatMap(subtopic => subtopic.concepts)) ?? [];

  it('registers the complete applied foundations chapter', () => {
    expect(chapter).toBeDefined();
    expect(chapter?.topics).toHaveLength(5);
    expect(concepts).toHaveLength(18);
    expect(new Set(concepts.map(item => item.id)).size).toBe(18);
  });

  it('provides theory, formulas, worked examples, pitfalls and diagnostics', () => {
    for (const item of concepts) {
      expect(item.formalDefinition.length).toBeGreaterThan(50);
      expect(item.intuitiveExplanation.length).toBeGreaterThan(20);
      expect(item.keyFormulas.length).toBeGreaterThan(0);
      expect(item.workedExamples.length).toBeGreaterThan(0);
      expect(item.workedExamples[0].stepByStepSolution.length).toBeGreaterThan(1);
      expect(item.commonPitfalls.length).toBeGreaterThan(0);
      expect(item.miniCheckQuestion?.options.length).toBeGreaterThanOrEqual(2);
      expect(item.miniCheckQuestion?.correctIndex).toBeGreaterThanOrEqual(0);
    }
  });

  it('maps concepts to relevant Data Science tracks without inventing PYQ provenance', () => {
    for (const item of concepts) {
      expect(item.examTracks.some(track => track === 'all' || track === 'ai_ml_foundations')).toBe(true);
      expect(item.examTracks).not.toContain('jee_main');
      expect(item.examTracks).not.toContain('neet');
    }
  });
});
