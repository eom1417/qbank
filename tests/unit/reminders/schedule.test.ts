import { describe, expect, it } from 'vitest';
import { dueSlot, localNow } from '../../../src/server/capabilities/reminders/domain/schedule.js';

// M51 (§26): a daily reminder slot in the learner's own zone, due from its time for two hours.

const goal = {
  questions: 10,
  done: 2,
  days: [] as number[],
  times: ['07:30'],
  timeZone: 'America/New_York',
  remindedSlot: null as string | null,
};

describe('reminder slots (M51)', () => {
  it('reads the local date, weekday and minute, across daylight saving', () => {
    expect(localNow(new Date('2026-07-01T11:30:00Z'), 'America/New_York')).toEqual({
      ...{ date: '2026-07-01', weekday: 3, minutes: 7 * 60 + 30 },
    });
    expect(localNow(new Date('2026-12-02T12:30:00Z'), 'America/New_York').minutes).toBe(450);
  });

  it('is due from its time for two hours, never before, and once', () => {
    expect(dueSlot(goal, new Date('2026-12-02T12:29:00Z'))).toBeNull();
    expect(dueSlot(goal, new Date('2026-12-02T12:30:00Z'))).toBe('2026-12-02T07:30');
    expect(dueSlot(goal, new Date('2026-12-02T14:31:00Z'))).toBeNull();
    const sent = { ...goal, remindedSlot: '2026-12-02T07:30' };
    expect(dueSlot(sent, new Date('2026-12-02T13:00:00Z'))).toBeNull();
    expect(dueSlot(sent, new Date('2026-12-03T13:00:00Z'))).toBe('2026-12-03T07:30');
  });

  it('stays quiet once the goal is met, with no goal, or on a day not chosen', () => {
    const noon = new Date('2026-12-02T13:00:00Z'); // a Wednesday
    expect(dueSlot({ ...goal, done: 10 }, noon)).toBeNull();
    expect(dueSlot({ ...goal, questions: 0 }, noon)).toBeNull();
    expect(dueSlot({ ...goal, days: [1, 5] }, noon)).toBeNull();
    expect(dueSlot({ ...goal, days: [3] }, noon)).toBe('2026-12-02T07:30');
  });
});
