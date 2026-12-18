import { describe, expect, it } from 'vitest';
import { reminderDue } from '../../../src/server/capabilities/reminders/domain/week.js';
import { monthKeyOf, weekKeyOf, weekStartOf } from '../../../src/server/platform/calendar.js';

// M44 (DEC-52): the goal week and when its reminder is due.

describe('the goal week', () => {
  it('starts on Monday 00:00 UTC, whatever the day', () => {
    expect(weekStartOf(new Date('2026-12-17T22:00:00Z')).toISOString()).toBe(
      '2026-12-14T00:00:00.000Z',
    );
    expect(weekStartOf(new Date('2026-12-14T00:00:00Z')).toISOString()).toBe(
      '2026-12-14T00:00:00.000Z',
    );
    expect(weekKeyOf(new Date('2026-12-20T23:59:59Z'))).toBe('2026-12-14');
    expect(weekKeyOf(new Date('2026-12-21T00:00:00Z'))).toBe('2026-12-21');
    expect(monthKeyOf(new Date('2026-12-31T23:59:59Z'))).toBe('2026-12');
    expect(monthKeyOf(new Date('2027-01-01T00:00:00Z'))).toBe('2027-01');
  });
});

describe('the reminder', () => {
  const goal = { questions: 50, done: 10, remindedWeek: null };
  it('is due once, after Thursday 15:00 UTC, while the goal is not met', () => {
    expect(reminderDue(goal, new Date('2026-12-17T14:59:00Z'))).toBe(false);
    expect(reminderDue(goal, new Date('2026-12-17T15:00:00Z'))).toBe(true);
    expect(
      reminderDue({ ...goal, remindedWeek: '2026-12-14' }, new Date('2026-12-18T10:00:00Z')),
    ).toBe(false);
    expect(
      reminderDue({ ...goal, remindedWeek: '2026-12-07' }, new Date('2026-12-18T10:00:00Z')),
    ).toBe(true);
  });

  it('is never due without a goal or once it is met', () => {
    const late = new Date('2026-12-19T10:00:00Z');
    expect(reminderDue({ ...goal, questions: 0 }, late)).toBe(false);
    expect(reminderDue({ ...goal, done: 50 }, late)).toBe(false);
  });
});
