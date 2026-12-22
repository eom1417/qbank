import type { QuestionState } from './mastery.js';

/** A browser match with the learner's state on it. */
export interface Ranked {
  status: string;
  number: number;
  book: string;
  year: number | null;
  state: QuestionState;
}

export type BrowseSort = 'book' | 'printed' | 'status' | 'last';

/** The learner's last result on a question; null when never answered. */
export const lastResultOf = (state: QuestionState) =>
  state.lastCorrect === null ? null : state.lastCorrect ? 'correct' : 'incorrect';

/** Weakest first: last answer wrong, then answered right, then never studied. */
const RANK = { incorrect: 0, correct: 1 } as const;
const rankOf = (r: Ranked) => {
  const last = lastResultOf(r.state);
  return last === null ? 2 : RANK[last];
};

const byNumber = (a: Ranked, b: Ranked) => a.number - b.number;

const ORDER: Record<BrowseSort, (a: Ranked, b: Ranked) => number> = {
  book: (a, b) => a.book.localeCompare(b.book) || (b.year ?? 0) - (a.year ?? 0) || byNumber(a, b),
  printed: byNumber,
  status: (a, b) => a.status.localeCompare(b.status) || byNumber(a, b),
  last: (a, b) => rankOf(a) - rankOf(b) || byNumber(a, b),
};

/** The matches in the chosen order; ties keep the order they came in (stable sort). */
export const sortedFor = <R extends Ranked>(rows: readonly R[], sort: BrowseSort): R[] =>
  [...rows].sort(ORDER[sort]);
