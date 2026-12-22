import { describe, expect, it } from 'vitest';
import { daysLeft, periodEnd } from '../../../src/web/capabilities/study/xr/round-period.js';

const at = (iso: string) => Date.parse(iso);

describe("a round's current period closes on the server's calendar (DEC-53)", () => {
  it('a week closes at 00:00 UTC on the Monday after it starts', () => {
    expect(periodEnd('weekly', '2026-12-21')).toBe(at('2026-12-28T00:00:00Z'));
    expect(periodEnd('weekly_exam', '2026-12-21')).toBe(at('2026-12-28T00:00:00Z'));
  });

  it('a month closes on the 1st of the next, across the year end', () => {
    expect(periodEnd('monthly', '2026-12')).toBe(at('2027-01-01T00:00:00Z'));
    expect(periodEnd('monthly', '2026-02')).toBe(at('2026-03-01T00:00:00Z'));
  });

  it('counts a part day as a day, and never below zero', () => {
    expect(daysLeft('weekly', '2026-12-21', at('2026-12-22T09:00:00Z'))).toBe(6);
    expect(daysLeft('weekly', '2026-12-21', at('2026-12-27T23:59:00Z'))).toBe(1);
    expect(daysLeft('weekly', '2026-12-21', at('2026-12-29T00:00:00Z'))).toBe(0);
    expect(daysLeft('monthly', '2026-12', at('2026-12-22T00:00:00Z'))).toBe(10);
  });
});
