import { describe, expect, it } from 'vitest';
import { paceOf } from '../../../src/web/capabilities/reminders/goal-pace.js';

// GOL-02 (DF-26): what is left of the weekly goal, spread over the study days left this week
// (today included), counted in the learner's own time zone. The week ends Monday 00:00 UTC.

const goal = {
  ...{ questions: 70, done: 20, days: [] as number[], timeZone: 'UTC' },
  weekStart: '2026-12-14T00:00:00.000Z',
};
const WEDNESDAY = new Date('2026-12-16T10:00:00Z');

describe('the remaining weekly goal per remaining study day (GOL-02)', () => {
  it('spreads what is left over every day left when no study days are chosen', () => {
    expect(paceOf(goal, WEDNESDAY)).toEqual({ remaining: 50, days: 5, perDay: 10 });
  });

  it('counts only the chosen study days, rounding up', () => {
    const chosen = { ...goal, days: [1, 3, 5] };
    expect(paceOf(chosen, WEDNESDAY)).toEqual({ remaining: 50, days: 2, perDay: 25 });
  });

  it('reads today in the learner’s zone', () => {
    const lateSunday = new Date('2026-12-20T22:00:00Z');
    expect(paceOf({ ...goal, timeZone: 'UTC' }, lateSunday)?.days).toBe(1);
    const tokyo = { ...goal, timeZone: 'Asia/Tokyo', days: [7] };
    expect(paceOf(tokyo, lateSunday)).toEqual({ remaining: 50, days: 0, perDay: null });
  });

  it('has nothing to spread without a goal, or once it is met', () => {
    expect(paceOf({ ...goal, questions: 0 }, WEDNESDAY)).toBeNull();
    expect(paceOf({ ...goal, done: 70 }, WEDNESDAY)).toBeNull();
  });
});
