import type { QuestionBankItem } from '../../src/types/curriculum';

// Stock wrong options that can be rejected without knowing the subject.
const FILLER = [
  /^Linearized Zero-Order Approximation/,
  /^Unconstrained Identity Bound/,
  /^Dimensionality Invariant Scaling/,
  /^An empirical rule that holds exclusively/,
  /^A heuristic approximation valid only when/,
  /^None of the core properties of .* hold/,
  /^Indeterminate without additional boundary constraints$/,
  /^Identically zero across the entire domain$/,
  /^Undefined due to singularity or domain violation$/,
  /^No valid solution exists under the stated hypotheses$/,
  /^The shortcut is always valid\.$/,
  /^Treating similar biological terms as interchangeable\.$/,
  /^Choosing an answer from a familiar keyword alone\.$/,
  /^Applying a broad rule without checking/,
  /^Applying a familiar (rule|shortcut|formula|theorem) without/,
  /^(Applying a theorem|Using a remembered shortcut) without/,
  /^Use the same shortcut for every/,
  /^Apply (a rule|the familiar equation) without/,
];

const MIN_OPTIONS = 3;
const normalise = (value: string) => value.toLowerCase().replace(/[$\s]/g, '').replace(/\.+$/, '');
const hasNumber = (value: string) => /\d/.test(value);

/**
 * Removes filler and repeated wrong options from auto-generated choice questions.
 * Returns null when what is left is not a fair question. Authored and
 * previous-year items are returned untouched, and correct answers never change.
 */
export function cleanGeneratedQuestion(question: QuestionBankItem): QuestionBankItem | null {
  const { id, options, correctAnswer, questionType } = question;
  if (!/^q-(gen|concept)-/.test(id) || !options?.length) return question;
  if (questionType !== 'single_choice' && questionType !== 'multiple_choice') return question;

  const correct = [correctAnswer].flat().map(String);
  const seen = new Set(correct.map(normalise));
  let kept = options.filter((option) => {
    if (correct.includes(option)) return true;
    const key = normalise(option);
    if (seen.has(key) || FILLER.some((pattern) => pattern.test(option))) return false;
    seen.add(key);
    return true;
  });

  // A worked example with a numeric answer is guessable beside prose choices.
  if (/-we-\d+$/.test(id) && questionType === 'single_choice' && hasNumber(correct[0])) {
    if (kept.filter((option) => !hasNumber(option)).length >= 2) {
      kept = kept.filter(hasNumber);
    }
  }

  if (kept.length === options.length) return question;
  if (kept.length < MIN_OPTIONS || kept.every((option) => correct.includes(option))) return null;
  return { ...question, options: kept };
}
