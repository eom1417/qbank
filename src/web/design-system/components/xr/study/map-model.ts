import type { Segment } from '../core/Segmented.js';
import type { MapCell } from './model.js';

export type MapFilter = 'all' | 'unanswered' | 'marked' | 'answered' | 'correct' | 'incorrect';
export type FilterSegment = Segment<MapFilter>;

/** Marked means "flagged or marked for review" — whichever the session uses. */
export const isMarked = (cell: MapCell) => cell.flagged || cell.marked;

const TESTS: Record<MapFilter, (cell: MapCell) => boolean> = {
  all: () => true,
  unanswered: (c) => !c.answered,
  marked: isMarked,
  answered: (c) => c.answered,
  correct: (c) => c.result === 'correct',
  incorrect: (c) => c.result === 'incorrect',
};

export const matches = (filter: MapFilter, cell: MapCell) => TESTS[filter](cell);

/** Live counts for every filter. */
export function countsOf(cells: readonly MapCell[]): Record<MapFilter, number> {
  const count = (filter: MapFilter) => cells.filter(TESTS[filter]).length;
  return {
    all: cells.length,
    unanswered: count('unanswered'),
    marked: count('marked'),
    answered: count('answered'),
    correct: count('correct'),
    incorrect: count('incorrect'),
  };
}

/** The next marked question after `from`, wrapping around; null when none is marked. */
export function nextMarked(cells: readonly MapCell[], from: number): number | null {
  const ordered = [...cells.slice(from + 1), ...cells.slice(0, from + 1)];
  return ordered.find((c) => isMarked(c) && c.position !== from)?.position ?? null;
}

/** Sections of 50 for long sessions ("1–50", "51–100"…); one section otherwise. */
export function sectionsOf(cells: readonly MapCell[], size = 50): MapCell[][] {
  if (cells.length <= size) return [cells.slice()];
  const out: MapCell[][] = [];
  for (let i = 0; i < cells.length; i += size) out.push(cells.slice(i, i + size));
  return out;
}
