import type { ShareResultsResponse } from '../../../contracts/sharing.js';

type QuestionResult = ShareResultsResponse['questions'][number];

/** The share of askings answered right; a question never asked counts as fully right. */
const rightRate = (q: QuestionResult) => (q.asked === 0 ? 1 : q.correct / q.asked);

/** Questions with the most missed first; ties put the most asked first. */
export const mostMissedFirst = (questions: readonly QuestionResult[]): QuestionResult[] =>
  [...questions].sort((a, b) => rightRate(a) - rightRate(b) || b.asked - a.asked);

/** A percent as a whole number with its sign, or a dash when there is none. */
export const percentText = (percent: number | null): string =>
  percent === null ? '—' : `${Math.round(percent)}%`;

type Attempt = ShareResultsResponse['attempts'][number];

/** One attempt as its table row shows it: who, the score when submitted, passed, and when. */
export function attemptView(attempt: Attempt) {
  const done = attempt.status === 'submitted';
  return {
    done,
    score: done ? `${attempt.correct ?? 0}/${attempt.total}` : null,
    percent: percentText(attempt.percent),
    passed: attempt.passed,
    at: attempt.submittedAt ?? attempt.startedAt,
  };
}

/** A share's record, newest first (DEC-39); the server's order is not relied on. */
export const newestFirst = <E extends { at: string }>(events: readonly E[]): E[] =>
  [...events].sort((a, b) => b.at.localeCompare(a.at));
