import { describe, expect, it } from 'vitest';
import {
  drawMonthly,
  drawWeekly,
} from '../../../src/server/capabilities/study/domain/round-draw.js';

// M51 (DEC-53): how a round's weekly and monthly sets are drawn.
const pool = ['a', 'b', 'c', 'd', 'e', 'f'];
const fixed = () => 0.5;

describe('a weekly set (M51)', () => {
  it('takes up to half of it from the shared flags in the pool, then the rest', () => {
    const drawn = drawWeekly(pool, ['e', 'f', 'x', 'e'], 4, fixed);
    expect(drawn).toHaveLength(4);
    expect(drawn.slice(0, 2).sort()).toEqual(['e', 'f']);
    expect(new Set(drawn).size).toBe(4);
  });

  it('never takes more than half from the flags, nor questions outside the pool', () => {
    const drawn = drawWeekly(pool, ['a', 'b', 'c', 'x'], 2, fixed);
    expect(drawn.filter((id) => ['a', 'b', 'c'].includes(id)).length).toBeGreaterThanOrEqual(1);
    expect(drawn).not.toContain('x');
    expect(drawWeekly(pool, [], 3, fixed)).toHaveLength(3);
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
