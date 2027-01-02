import { describe, expect, it } from 'vitest';
import { CURRICULUM_DATA } from '../src/data/curriculumData';
import { JEE_MAIN_CHEMISTRY_GAPS } from '../src/data/curricula/jeeMainChemistryGaps';

const authored = JEE_MAIN_CHEMISTRY_GAPS.flatMap((addition) =>
  addition.topics!.flatMap((topic) => topic.subtopics.flatMap((sub) => sub.concepts)),
);
const live = CURRICULUM_DATA.find((s) => s.id === 'chemistry')!.chapters.flatMap((chapter) =>
  chapter.topics.flatMap((t) => t.subtopics.flatMap((sub) => sub.concepts)),
);

describe('JEE Main chemistry gap lessons', () => {
  it('registers every authored lesson exactly once in the live curriculum', () => {
    for (const concept of authored) {
      expect(live.filter((item) => item.id === concept.id), concept.id).toHaveLength(1);
    }
  });

  it('gives each check question four distinct options and a valid answer', () => {
    for (const { id, miniCheckQuestion } of authored) {
      const check = miniCheckQuestion!;
      expect(new Set(check.options).size, id).toBe(4);
      expect(check.options[check.correctIndex], id).toBeTruthy();
    }
  });
});
