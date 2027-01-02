import { describe, expect, it } from 'vitest';
import { cleanGeneratedQuestion } from '../server/data/generatedQuestionCleanup';
import { MASTER_QUESTION_BANK } from '../server/data/questionBankData';
import type { QuestionBankItem } from '../src/types/curriculum';

const item = (id: string, options: string[], correctAnswer: string | string[] = options[0]) =>
  ({ id, options, correctAnswer, questionType: Array.isArray(correctAnswer) ? 'multiple_choice' : 'single_choice' }) as QuestionBankItem;

describe('generated question cleanup', () => {
  it('drops filler and repeated options but keeps the answer', () => {
    const result = cleanGeneratedQuestion(
      item('q-gen-a', ['Frenkel.', 'Frenkel', 'Schottky', 'Metal excess', 'The shortcut is always valid.']),
    );
    expect(result?.options).toEqual(['Frenkel.', 'Schottky', 'Metal excess']);
  });

  it('removes a question left with too few choices', () => {
    expect(cleanGeneratedQuestion(item('q-concept-x-we-1', ['v/2', 'T∝r²', 'Proportional to r', 'None']))).toBeNull();
  });

  it('leaves authored items untouched', () => {
    const authored = item('authored-1', ['A', 'A.', 'The shortcut is always valid.']);
    expect(cleanGeneratedQuestion(authored)).toBe(authored);
  });

  it('leaves every generated item in the live bank clean', () => {
    for (const question of MASTER_QUESTION_BANK) {
      expect(cleanGeneratedQuestion(question), question.id).toBe(question);
    }
  });
});
