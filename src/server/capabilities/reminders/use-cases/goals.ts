import type { WeeklyGoalResponse } from '../../../../contracts/reminders.js';
import type { Actor } from '../../identity/index.js';
import { weekEndOf, weekKeyOf, weekStartOf } from '../../../platform/calendar.js';
import { reminderDue } from '../domain/week.js';
import type { ReminderDeps } from './deps.js';

const doneThisWeek = (deps: ReminderDeps, ownerId: string, now: Date) =>
  deps.answeredBetween(ownerId, weekStartOf(now), weekEndOf(now));

/** The account's goal and how far this week has come. */
export async function weeklyGoal(deps: ReminderDeps, actor: Actor): Promise<WeeklyGoalResponse> {
  const now = deps.clock.now();
  const goal = await deps.goals.goalOf(actor.accountId);
  return {
    questions: goal?.questions ?? 0,
    done: await doneThisWeek(deps, actor.accountId, now),
    weekStart: weekStartOf(now).toISOString(),
  };
}

export async function setWeeklyGoal(deps: ReminderDeps, actor: Actor, questions: number) {
  await deps.goals.setGoal(actor.accountId, questions, deps.clock.now());
  return weeklyGoal(deps, actor);
}

/** Pushes to each of the account's browsers; a browser its push service calls gone is forgotten. */
export async function pushToAccount(deps: ReminderDeps, ownerId: string) {
  let sent = 0;
  for (const subscription of await deps.pushes.subscriptionsOf(ownerId)) {
    const outcome = await deps.send(subscription.endpoint);
    if (outcome === 'gone') await deps.pushes.forget(subscription.id);
    if (outcome === 'sent') sent += 1;
  }
  return sent;
}

/**
 * The hourly check: each account behind on its goal after Thursday 15:00 UTC is reminded once
 * that week. Returns how many accounts were reminded.
 */
export async function remindDue(deps: ReminderDeps): Promise<number> {
  if (deps.publicKey === null) return 0;
  const now = deps.clock.now();
  let reminded = 0;
  for (const goal of await deps.goals.goalsToCheck()) {
    const done = await doneThisWeek(deps, goal.owner_id, now);
    const state = { questions: goal.questions, done, remindedWeek: goal.reminded_week };
    if (!reminderDue(state, now)) continue;
    await deps.goals.markReminded(goal.owner_id, weekKeyOf(now));
    if ((await pushToAccount(deps, goal.owner_id)) > 0) reminded += 1;
  }
  return reminded;
}
