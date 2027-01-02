import { describe, expect, it } from 'vitest';
import { CURRICULUM_DATA } from '../src/data/curriculumData';
import { JEE_MAIN_PHYSICS_GAPS } from '../src/data/curricula/jeeMainPhysicsGaps';

const authored = JEE_MAIN_PHYSICS_GAPS.flatMap((addition) =>
  addition.topics!.flatMap((topic) => topic.subtopics.flatMap((sub) => sub.concepts)),
);
const live = CURRICULUM_DATA.find((s) => s.id === 'physics')!.chapters.flatMap((chapter) =>
  chapter.topics.flatMap((t) => t.subtopics.flatMap((sub) => sub.concepts)),
);

describe('JEE Main physics gap lessons', () => {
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

describe('JEE Main physics practice', () => {
  it('retains authored examples and mini-checks for every new physics concept', async () => {
    const { MASTER_QUESTION_BANK } = await import('../server/data/questionBankData');
    for (const { id } of authored) {
      const items = MASTER_QUESTION_BANK.filter((q) => q.conceptId === id);
      expect(items.map((q) => q.id)).toEqual(expect.arrayContaining([
        `${id}-practice-1`, `${id}-practice-2`, `q-concept-${id}-check`,
      ]));
      for (const q of items) {
        expect(new Set(q.options).size, q.id).toBeGreaterThanOrEqual(3);
        expect(q.options, q.id).toContain(q.correctAnswer);
      }
    }
  });
});
