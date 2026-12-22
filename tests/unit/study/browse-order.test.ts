import { describe, expect, it } from 'vitest';
import {
  lastResultOf,
  sortedFor,
} from '../../../src/server/capabilities/study/domain/browse-order.js';
import type { QuestionState } from '../../../src/server/capabilities/study/domain/mastery.js';

const state = (lastCorrect: boolean | null): QuestionState => ({
  level: 'new',
  streak: 0,
  attempts: lastCorrect === null ? 0 : 1,
  lastCorrect,
  due: null,
  isDue: false,
});

const row = (id: string, more: Partial<{ book: string; year: number | null; number: number }>) => ({
  id,
  status: 'eligible',
  number: more.number ?? 1,
  book: more.book ?? 'Book',
  year: more.year ?? null,
  state: state(null),
});

describe('question browser order (S-07)', () => {
  it('orders by book, newest edition first, then printed number', () => {
    const rows = [
      row('c', { book: 'B', number: 1 }),
      row('b', { book: 'A', year: 2018, number: 2 }),
      row('a', { book: 'A', year: 2022, number: 9 }),
      row('d', { book: 'A', year: 2018, number: 1 }),
    ];
    expect(sortedFor(rows, 'book').map((r) => r.id)).toEqual(['a', 'd', 'b', 'c']);
    expect(sortedFor(rows, 'printed').map((r) => r.id)).toEqual(['c', 'd', 'b', 'a']);
  });

  it('puts the weakest first: wrong, then right, then never answered', () => {
    const rows = [
      { ...row('never', {}), state: state(null) },
      { ...row('right', {}), state: state(true) },
      { ...row('wrong', {}), state: state(false) },
    ];
    expect(sortedFor(rows, 'last').map((r) => r.id)).toEqual(['wrong', 'right', 'never']);
    expect(rows.map((r) => lastResultOf(r.state))).toEqual([null, 'correct', 'incorrect']);
  });
});
