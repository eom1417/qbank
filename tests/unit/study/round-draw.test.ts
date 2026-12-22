import { describe, expect, it } from 'vitest';
import {
  drawMonthly,
  unionInPool,
} from '../../../src/server/capabilities/study/domain/round-draw.js';

// M51 (DEC-53), DEC-67: how a round's weekly and monthly sets are drawn.
const pool = ['a', 'b', 'c', 'd', 'e', 'f'];
const fixed = () => 0.5;

describe('a weekly review or exam set (DEC-67)', () => {
  it('is exactly the given questions in the pool, each once, in the pool’s order', () => {
    expect(unionInPool(pool, ['e', 'b', 'x', 'e', 'b'])).toEqual(['b', 'e']);
  });

  it('is never filled at random: nothing given, nothing drawn', () => {
    expect(unionInPool(pool, [])).toEqual([]);
    expect(unionInPool(pool, ['x', 'y'])).toEqual([]);
  });
});

describe('a monthly set (M51)', () => {
  it('avoids the weekly sets and anything a member answered', () => {
    const seen = new Map([['c', 1]]);
    const drawn = drawMonthly(pool, { weekly: ['a', 'b'], seen }, 3, fixed);
    expect(drawn.sort()).toEqual(['d', 'e', 'f']);
  });

  it('fills from the least seen only when too few are fresh', () => {
    const seen = new Map([
      ['a', 5],
      ['b', 1],
      ['c', 3],
    ]);
    const drawn = drawMonthly(['a', 'b', 'c', 'd'], { weekly: [], seen }, 3, fixed);
    expect(drawn).toEqual(['d', 'b', 'c']);
  });
});
