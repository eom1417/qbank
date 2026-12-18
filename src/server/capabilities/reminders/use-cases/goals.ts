import type {
  GoalSchedule,
  WeeklyGoalRequest,
  WeeklyGoalResponse,
} from '../../../../contracts/reminders.js';
import { notFound } from '../../../platform/errors/index.js';
import type { Actor } from '../../identity/index.js';
import { weekEndOf, weekKeyOf, weekStartOf } from '../../../platform/calendar.js';
import { dueSlot } from '../domain/schedule.js';
import { reminderDue } from '../domain/week.js';
import type { ReminderDeps } from './deps.js';

const NO_SCHEDULE: GoalSchedule = { bankIds: [], days: [], times: [], timeZone: 'UTC' };

type GoalRow = NonNullable<Awaited<ReturnType<ReminderDeps['goals']['goalOf']>>>;

const scheduleOf = (goal: GoalRow | undefined): GoalSchedule =>
  goal
    ? { bankIds: goal.bank_ids, days: goal.days, times: goal.times, timeZone: goal.time_zone }
    : NO_SCHEDULE;

const doneThisWeek = (deps: ReminderDeps, ownerId: string, now: Date, bankIds: readonly string[]) =>
  deps.answeredBetween(ownerId, weekStartOf(now), weekEndOf(now), bankIds);

/** The account's goal, its schedule, and how far this week has come in its banks. */
export async function weeklyGoal(deps: ReminderDeps, actor: Actor): Promise<WeeklyGoalResponse> {
  const now = deps.clock.now();
  const goal = await deps.goals.goalOf(actor.accountId);
  const schedule = scheduleOf(goal);
  return {
    questions: goal?.questions ?? 0,
    done: await doneThisWeek(deps, actor.accountId, now, schedule.bankIds),
    weekStart: weekStartOf(now).toISOString(),
    ...schedule,
  };
}

/** Sets the goal; what the request leaves out keeps its saved value. Banks must be the account's. */
export async function setWeeklyGoal(deps: ReminderDeps, actor: Actor, request: WeeklyGoalRequest) {
  const saved = scheduleOf(await deps.goals.goalOf(actor.accountId));
  const schedule: GoalSchedule = {
    bankIds: [...new Set(request.bankIds ?? saved.bankIds)],
    days: [...new Set(request.days ?? saved.days)].sort(),
    times: [...new Set(request.times ?? saved.times)].sort(),
    timeZone: request.timeZone ?? saved.timeZone,
  };
  for (const bankId of schedule.bankIds)
    if (!(await deps.ownsBank(actor.accountId, bankId))) throw notFound();
  await deps.goals.setGoal(actor.accountId, request.questions, schedule, deps.clock.now());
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
 * Whether this goal's reminder is claimed now: a daily slot at the learner's own times when it
 * has any (M51), else the weekly Thursday reminder (M44). The claim is a conditional write, so
 * each reminder goes out once however many checks run.
 */
async function claimDue(deps: ReminderDeps, goal: GoalRow, now: Date) {
  const done = await doneThisWeek(deps, goal.owner_id, now, goal.bank_ids);
  if (goal.times.length > 0) {
    const slot = dueSlot(
      {
        ...{ questions: goal.questions, done, days: goal.days, times: goal.times },
        ...{ timeZone: goal.time_zone, remindedSlot: goal.reminded_slot },
      },
      now,
    );
    return slot !== null && deps.goals.claimSlot(goal.owner_id, slot);
  }
  const state = { questions: goal.questions, done, remindedWeek: goal.reminded_week };
  return reminderDue(state, now) && deps.goals.markReminded(goal.owner_id, weekKeyOf(now));
}

/** The reminder check: each account due a reminder is reminded once. Returns how many were. */
export async function remindDue(deps: ReminderDeps): Promise<number> {
  if (deps.publicKey === null) return 0;
  const now = deps.clock.now();
  let reminded = 0;
  for (const goal of await deps.goals.goalsToCheck()) {
    if (!(await claimDue(deps, goal, now))) continue;
    if ((await pushToAccount(deps, goal.owner_id)) > 0) reminded += 1;
  }
  return reminded;
}
