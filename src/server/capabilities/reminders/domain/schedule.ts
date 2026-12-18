// M51 (§26): the daily reminders of a goal with times, in the learner's own time zone. A slot is
// one local date and time; it is due from that time for a while (a server restart or a slow check
// still sends it), never before, never on a day the learner did not choose, and only once.

/** How late a reminder may still go out after its time. */
const LATE_MINUTES = 120;

export interface ScheduledGoal {
  questions: number;
  done: number;
  days: readonly number[];
  times: readonly string[];
  timeZone: string;
  remindedSlot: string | null;
}

interface LocalNow {
  date: string;
  /** ISO weekday, 1 Monday … 7 Sunday. */
  weekday: number;
  minutes: number;
}

const WEEKDAYS: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

/** The date, weekday and minute of the day where the learner is. */
export function localNow(now: Date, timeZone: string): LocalNow {
  const parts = new Intl.DateTimeFormat('en-US', {
    ...{ timeZone, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit' },
    ...{ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' },
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '';
  return {
    date: `${part('year')}-${part('month')}-${part('day')}`,
    weekday: WEEKDAYS[part('weekday')] ?? 0,
    minutes: Number(part('hour')) * 60 + Number(part('minute')),
  };
}

const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** The slot to remind of now ("2026-12-18T07:30"), or null when none is due. */
export function dueSlot(goal: ScheduledGoal, now: Date): string | null {
  if (goal.questions <= 0 || goal.done >= goal.questions || goal.times.length === 0) return null;
  const here = localNow(now, goal.timeZone);
  if (goal.days.length > 0 && !goal.days.includes(here.weekday)) return null;
  const passed = [...goal.times].sort().filter((time) => {
    const late = here.minutes - minutesOf(time);
    return late >= 0 && late <= LATE_MINUTES;
  });
  const time = passed.at(-1);
  if (!time) return null;
  const slot = `${here.date}T${time}`;
  return slot === goal.remindedSlot ? null : slot;
}
