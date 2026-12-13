import React from 'react';
import type { QuestionAttempt } from '../../types';

const levels = [
  ['unsure', 'Unsure'],
  ['somewhat', 'Somewhat sure'],
  ['confident', 'Confident'],
] as const;

/** Descriptive counts only: a question can be attempted more than once. */
export function summarizeConfidence(attempts: QuestionAttempt[]) {
  const rows = levels.map(([level, label]) => {
    const included = attempts.filter(a => a?.confidence === level && a.verification === 'bank' && typeof a.isCorrect === 'boolean');
    return { level, label, total: included.length, correct: included.filter(a => a.isCorrect).length };
  });
  const excluded = attempts.filter(a => levels.some(([level]) => level === a?.confidence) &&
    !(a.verification === 'bank' && typeof a.isCorrect === 'boolean')).length;
  return { rows, excluded };
}

export const ConfidenceSummary: React.FC<{ attempts: QuestionAttempt[] }> = ({ attempts }) => {
  const { rows, excluded } = summarizeConfidence(attempts);
  const total = rows.reduce((sum, row) => sum + row.total, 0);
  return (
    <section aria-labelledby="confidence-title" className="rounded-2xl bg-surface border border-line p-5 space-y-3 elev-1">
      <h3 id="confidence-title" className="text-sm font-bold text-ink">Confidence check-in</h3>
      <p className="text-xs text-ink-soft">Optional confidence choices compared with bank-checked answers on this device. This is a practice summary, not a measure of mastery or a prediction; repeated questions count again.</p>
      {total === 0 ? <p className="text-sm text-ink-soft">No bank-checked attempts with confidence recorded yet. You can choose a confidence level before submitting a practice answer.</p> : (
        <ul className="space-y-1 text-sm text-ink tabular-nums">
          {rows.map(row => <li key={row.level}>{row.label}: {row.total ? `${row.correct} correct out of ${row.total}` : 'no recorded attempts'}</li>)}
        </ul>
      )}
      {excluded > 0 && <p className="text-xs text-ink-soft tabular-nums">{excluded} self-checked, provisional, or older unverified attempt{excluded === 1 ? '' : 's'} excluded. Offline records remain provisional in this device summary even after sync.</p>}
      <p className="text-xs text-ink-muted">Only the most recent 200 locally recorded attempts are kept. Clearing browser storage removes this summary.</p>
    </section>
  );
};
