import type { QuestionBankItem } from '../types/curriculum';

export type SubmittedAnswer = string | number | string[];

type GradingQuestion = Pick<QuestionBankItem, 'questionType' | 'correctAnswer' | 'numericalTolerance'>;

const normalize = (value: string | number) =>
  String(value)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
const numericPattern = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;

/** Reject missing, oversized or malformed answer payloads before recording. */
export function isValidSubmittedAnswer(value: unknown): value is SubmittedAnswer {
  if (typeof value === 'number') return Number.isFinite(value);
  if (typeof value === 'string') return value.trim().length > 0 && value.length <= 16384;
  return Array.isArray(value) && value.length > 0 && value.length <= 64 &&
    value.every(item => typeof item === 'string' && item.trim().length > 0 && item.length <= 4096) &&
    value.reduce((length, item) => length + item.length, 0) <= 16384;
}

/**
 * Match old comma-joined multi-select submissions without splitting option text:
 * options may contain commas themselves (for example, mathematical intervals).
 * Bound the search to the expected choices, with a practical upper limit.
 */
function matchesLegacyMultiselect(raw: string, expected: string[]): boolean {
  if (expected.length > 8) return false;
  const target = normalize(raw);
  const candidates = expected.map(normalize);
  const search = (prefix: string, remaining: string[]): boolean => {
    if (remaining.length === 0) return prefix === target;
    for (let index = 0; index < remaining.length; index++) {
      const next = prefix ? `${prefix}, ${remaining[index]}` : remaining[index];
      if (target.startsWith(next) && search(next, remaining.filter((_, i) => i !== index))) return true;
    }
    return false;
  };
  return search('', candidates);
}

function splitMultiAnswerInput(raw: SubmittedAnswer): string[] {
  if (Array.isArray(raw)) {
    return raw.map((item) => normalize(item)).filter(Boolean);
  }
  const str = String(raw).trim();
  if (str.startsWith('[')) {
    try {
      const parsed = JSON.parse(str);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => normalize(String(item))).filter(Boolean);
      }
    } catch {
      // fall through
    }
  }
  const delimiter = str.includes('|') ? '|' : str.includes(';') ? ';' : ',';
  return str
    .split(delimiter)
    .map((part) => normalize(part))
    .filter(Boolean);
}

/** Grade using a question's own answer key. Caller is responsible for provenance. */
export function gradeQuestionAnswer(question: GradingQuestion, selectedAnswer: SubmittedAnswer): boolean {
  if (question.questionType === 'multiple_choice') {
    const expected = Array.isArray(question.correctAnswer) ? question.correctAnswer : [String(question.correctAnswer)];
    if (expected.length === 0) return false;
    if (!Array.isArray(selectedAnswer)) {
      return typeof selectedAnswer === 'string' && matchesLegacyMultiselect(selectedAnswer, expected);
    }
    if (selectedAnswer.length !== expected.length) return false;
    const actual = selectedAnswer.map(normalize).sort();
    const correct = expected.map(normalize).sort();
    return actual.every((value, index) => value === correct[index]);
  }

  if (question.questionType === 'fill_in_blank') {
    const expectedList = Array.isArray(question.correctAnswer)
      ? question.correctAnswer.map(normalize).filter(Boolean)
      : splitMultiAnswerInput(String(question.correctAnswer));
    if (expectedList.length === 0) return false;

    const actualList = Array.isArray(selectedAnswer)
      ? selectedAnswer.map(normalize).filter(Boolean)
      : splitMultiAnswerInput(selectedAnswer);

    if (expectedList.length === 1 && !Array.isArray(selectedAnswer)) {
      const candidate = normalize(selectedAnswer);
      if (candidate === expectedList[0]) return true;
      const synonyms = expectedList[0].split('/').map(normalize).filter(Boolean);
      return synonyms.includes(candidate);
    }

    if (actualList.length !== expectedList.length) return false;
    return expectedList.every((exp, idx) => {
      if (actualList[idx] === exp) return true;
      const synonyms = exp.split('/').map(normalize).filter(Boolean);
      return synonyms.includes(actualList[idx]);
    });
  }

  if (question.questionType === 'match_following') {
    const normalizePair = (rawPair: string) =>
      normalize(rawPair).replace(/\s*(?:->|=>)\s*/g, '=>');
    const expectedPairs = (
      Array.isArray(question.correctAnswer)
        ? question.correctAnswer.map(normalizePair).filter(Boolean)
        : splitMultiAnswerInput(String(question.correctAnswer)).map(normalizePair)
    ).sort();
    if (expectedPairs.length === 0) return false;

    let actualPairs: string[] = [];
    if (Array.isArray(selectedAnswer)) {
      actualPairs = selectedAnswer.map(normalizePair).filter(Boolean).sort();
    } else if (typeof selectedAnswer === 'string') {
      const trimmed = selectedAnswer.trim();
      if (trimmed.startsWith('{')) {
        try {
          const obj = JSON.parse(trimmed) as Record<string, string>;
          actualPairs = Object.entries(obj)
            .map(([k, v]) => normalizePair(`${k}=>${v}`))
            .sort();
        } catch {
          actualPairs = splitMultiAnswerInput(trimmed).map(normalizePair).sort();
        }
      } else {
        actualPairs = splitMultiAnswerInput(trimmed).map(normalizePair).sort();
      }
    }

    if (actualPairs.length !== expectedPairs.length) return false;
    return expectedPairs.every((val, idx) => val === actualPairs[idx]);
  }

  if (question.questionType === 'drag_drop') {
    const expectedOrder = Array.isArray(question.correctAnswer)
      ? question.correctAnswer.map(normalize).filter(Boolean)
      : splitMultiAnswerInput(String(question.correctAnswer));
    if (expectedOrder.length === 0) return false;
    const actualOrder = splitMultiAnswerInput(selectedAnswer);
    if (actualOrder.length !== expectedOrder.length) return false;
    return expectedOrder.every((val, idx) => val === actualOrder[idx]);
  }

  if (Array.isArray(selectedAnswer) || Array.isArray(question.correctAnswer)) return false;
  if (question.questionType === 'numerical') {
    const actualText = normalize(selectedAnswer);
    const expectedText = normalize(question.correctAnswer);
    // Some historical "numerical" items have symbolic answers. Do not parse a
    // partial number from a formula; require an exact normalized match instead.
    if (numericPattern.test(expectedText)) {
      if (!numericPattern.test(actualText)) return false;
      const actual = Number(actualText);
      const expected = Number(expectedText);
      const tolerance = question.numericalTolerance ?? 0.05;
      if (!Number.isFinite(actual) || !Number.isFinite(expected) || !Number.isFinite(tolerance) || tolerance < 0) return false;
      if (tolerance === 0) return actual === expected;
      // Accommodate binary rounding at the boundary without materially widening
      // a small tolerance, especially for large expected values.
      const rounding = Math.min(tolerance * 1e-12, Number.EPSILON * Math.max(1, Math.abs(expected), Math.abs(actual)) * 4);
      return Math.abs(actual - expected) <= tolerance + rounding;
    }
  }
  return normalize(selectedAnswer) === normalize(question.correctAnswer);
}
