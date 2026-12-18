// The server's calendar (M44–M46): weeks start on Monday at 00:00 UTC and months on the 1st at
// 00:00 UTC, the same instant for everyone, so goals, reminders and rounds agree without knowing
// each browser's time zone.

const DAY_MS = 24 * 60 * 60 * 1000;

/** The Monday 00:00 UTC that starts the week of `now`. */
export function weekStartOf(now: Date): Date {
  const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const sinceMonday = (now.getUTCDay() + 6) % 7;
  return new Date(midnight - sinceMonday * DAY_MS);
}

/** The week's name: its Monday as YYYY-MM-DD. */
export const weekKeyOf = (now: Date) => weekStartOf(now).toISOString().slice(0, 10);

/** The Monday 00:00 UTC after the week of `now`. */
export const weekEndOf = (now: Date) => new Date(weekStartOf(now).getTime() + 7 * DAY_MS);

/** The month's name: YYYY-MM (UTC). */
export const monthKeyOf = (now: Date) => now.toISOString().slice(0, 7);
