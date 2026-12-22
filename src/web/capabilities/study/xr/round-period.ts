import type { RoundKind } from '../../../../contracts/study-rounds.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The instant a round's current period closes, from the server's period name (DEC-53): a week
 * ("YYYY-MM-DD", its Monday) closes seven days after it starts, a month ("YYYY-MM") on the 1st
 * of the next, both at 00:00 UTC.
 */
export function periodEnd(kind: RoundKind, period: string): number {
  if (kind !== 'monthly') return Date.parse(`${period}T00:00:00Z`) + 7 * DAY_MS;
  const [year = 0, month = 1] = period.split('-').map(Number);
  return Date.UTC(year, month, 1);
}

/** Whole days left until the period closes, counting a part day as one; never below zero. */
export const daysLeft = (kind: RoundKind, period: string, now: number) =>
  Math.max(0, Math.ceil((periodEnd(kind, period) - now) / DAY_MS));
