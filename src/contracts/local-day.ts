// The learner's calendar days (BE-26, GOL-02): shared by the server's due forecast and the
// client's goal pace, so both count a day the same way in the learner's own time zone.

const DAY_MS = 24 * 60 * 60 * 1000;

/** The calendar date ("YYYY-MM-DD") each instant falls on in the zone. */
export function localDateIn(timeZone: string): (at: Date) => string {
  const format = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return (at) => format.format(at);
}

/** The calendar date `days` after `date` ("YYYY-MM-DD"). */
export const plusDays = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
