import { describe, expect, it } from 'vitest';
import { CURRICULUM_DATA } from '../src/data/curriculumData';
import { MASTER_QUESTION_BANK } from '../server/data/questionBankData';

const physics = CURRICULUM_DATA.find((subject) => subject.id === 'physics');

function conceptsForChapter(chapterId: string) {
  const chapter = physics?.chapters.find((item) => item.id === chapterId);
  return chapter?.topics.flatMap((topic) =>
    topic.subtopics.flatMap((subtopic) => subtopic.concepts)
  ) ?? [];
}

describe('Physics expansion registration', () => {
  it('registers the foundations and advanced Physics chapters in the live curriculum', () => {
    expect(physics).toBeDefined();
    expect(physics?.chapters.some((chapter) => chapter.id === 'physics-ch-measurement-vectors')).toBe(true);
    expect(physics?.chapters.some((chapter) => chapter.id === 'physics-ch-circular-dynamics')).toBe(true);
    expect(physics?.chapters.some((chapter) => chapter.id === 'physics-ch-thermal-transfer')).toBe(true);
    expect(physics?.chapters.some((chapter) => chapter.id === 'physics-ch-shm-waves-advanced')).toBe(true);
  });

  it('exposes authored concepts from the previously unregistered expansions', () => {
    expect(conceptsForChapter('physics-ch-measurement-vectors').map((concept) => concept.id)).toEqual(
      expect.arrayContaining([
        'concept-dimensional-analysis',
        'concept-measurement-errors',
        'concept-vectors-components',
        'concept-vector-products',
      ])
    );
    expect(conceptsForChapter('physics-ch-thermal-transfer').map((concept) => concept.id)).toEqual(
      expect.arrayContaining([
        'concept-conduction-fourier',
        'concept-convection-radiation',
        'concept-heat-engine-efficiency',
        'physics-concept-entropy-second-law',
      ])
    );
  });

  it('makes registered expansion concepts available to the question bank', () => {
    const expectedIds = [
      'concept-dimensional-analysis',
      'concept-vectors-components',
      'concept-conduction-fourier',
      'concept-heat-engine-efficiency',
    ];
    for (const conceptId of expectedIds) {
      expect(MASTER_QUESTION_BANK.some((question) => question.conceptId === conceptId), conceptId).toBe(true);
    }
  });
});
