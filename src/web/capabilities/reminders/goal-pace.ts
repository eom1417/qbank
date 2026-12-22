import { localDateIn, plusDays } from '../../../contracts/local-day.js';
import type { WeeklyGoalResponse } from '../../../contracts/reminders.js';

// GOL-02 (DF-26): the weekly goal's remaining questions over the study days left this week.

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

type Goal = Pick<WeeklyGoalResponse, 'questions' | 'done' | 'days' | 'timeZone' | 'weekStart'>;

export interface Pace {
  remaining: number;
  /** Study days left this week, today included, in the learner's zone. */
  days: number;
  /** Questions a day to meet the goal; null when no study day is left. */
  perDay: number | null;
}

/** Each local date ("YYYY-MM-DD") from `from` to `to`, in the zone. */
function localDates(timeZone: string, from: Date, to: Date): string[] {
  const dateOf = localDateIn(timeZone);
  const last = dateOf(to);
  const dates: string[] = [];
  for (let day = dateOf(from); day <= last; day = plusDays(day, 1)) dates.push(day);
  return dates;
}

/** ISO weekday of a calendar date: 1 Monday … 7 Sunday. */
const isoDay = (date: string) => ((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;

/** What is left and how much a day; null without a goal or once it is met. */
export function paceOf(goal: Goal, now: Date): Pace | null {
  const remaining = goal.questions - goal.done;
  if (goal.questions <= 0 || remaining <= 0) return null;
  const weekEnd = new Date(Date.parse(goal.weekStart) + WEEK_MS - 1);
  const days = localDates(goal.timeZone, now, weekEnd).filter(
    (date) => goal.days.length === 0 || goal.days.includes(isoDay(date)),
  ).length;
  return { remaining, days, perDay: days > 0 ? Math.ceil(remaining / days) : null };
}
