// M44 (DEC-52): when a weekly goal's reminder is due. The week is the server calendar's.
import { weekKeyOf, weekStartOf } from '../../../platform/calendar.js';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Thursday at 15:00 UTC: past the middle of the week, time enough to catch up. */
const REMIND_AFTER_MS = 3 * DAY_MS + 15 * 60 * 60 * 1000;

export interface GoalState {
  questions: number;
  done: number;
  remindedWeek: string | null;
}

/** Remind once a week, after Thursday 15:00 UTC, while a set goal is not yet met. */
export function reminderDue(goal: GoalState, now: Date): boolean {
  if (goal.questions <= 0 || goal.done >= goal.questions) return false;
  if (goal.remindedWeek === weekKeyOf(now)) return false;
  return now.getTime() - weekStartOf(now).getTime() >= REMIND_AFTER_MS;
}
