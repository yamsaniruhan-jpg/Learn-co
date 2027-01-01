import type { QuestionBankItem } from '../../src/types/curriculum';

/** Strict IChO bank eligibility: NSEC/JEE questions are not silently substituted. */
export function isIchoChemistryQuestion(
  question: Pick<QuestionBankItem, 'subjectId' | 'examTracks' | 'chapterId'>
): boolean {
  return question.subjectId === 'chemistry' &&
    (question.examTracks.includes('icho') || question.chapterId.includes('icho'));
}
