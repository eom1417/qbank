import type { GoalSchedule } from '../../../../contracts/reminders.js';
import type { Db } from '../../../platform/db/index.js';

/** The goal's columns as the use-cases write them (M51 schedule beside the M44 count). */
const columnsOf = (questions: number, schedule: GoalSchedule, now: Date) => ({
  questions,
  bank_ids: [...schedule.bankIds],
  days: [...schedule.days],
  times: [...schedule.times],
  time_zone: schedule.timeZone,
  updated_at: now,
});

/** Weekly goals (M44, DEC-52); each read or write names its owner. */
export function createGoalRepository(db: Db) {
  return {
    goalOf: (ownerId: string) =>
      db.selectFrom('weekly_goal').selectAll().where('owner_id', '=', ownerId).executeTakeFirst(),
    async setGoal(ownerId: string, questions: number, schedule: GoalSchedule, now: Date) {
      const columns = columnsOf(questions, schedule, now);
      await db
        .insertInto('weekly_goal')
        .values({ owner_id: ownerId, ...columns })
        .onConflict((oc) => oc.column('owner_id').doUpdateSet(columns))
        .execute();
    },
    /** Accounts with a goal and at least one browser to remind. */
    goalsToCheck: () =>
      db
        .selectFrom('weekly_goal')
        .selectAll()
        .where('questions', '>', 0)
        .where((eb) =>
          eb.exists(
            eb
              .selectFrom('push_subscription')
              .select('id')
              .whereRef('push_subscription.owner_id', '=', 'weekly_goal.owner_id'),
          ),
        )
        .execute(),
    /** Claims the weekly reminder once: false when another check already sent it. */
    async markReminded(ownerId: string, week: string) {
      const done = await db
        .updateTable('weekly_goal')
        .set({ reminded_week: week })
        .where('owner_id', '=', ownerId)
        .where((eb) => eb.or([eb('reminded_week', 'is', null), eb('reminded_week', '<>', week)]))
        .executeTakeFirst();
      return Number(done.numUpdatedRows) === 1;
    },
    /** Claims one daily reminder slot once (M51): false when it was already sent. */
    async claimSlot(ownerId: string, slot: string) {
      const done = await db
        .updateTable('weekly_goal')
        .set({ reminded_slot: slot })
        .where('owner_id', '=', ownerId)
        .where((eb) => eb.or([eb('reminded_slot', 'is', null), eb('reminded_slot', '<>', slot)]))
        .executeTakeFirst();
      return Number(done.numUpdatedRows) === 1;
    },
  };
}

export type GoalRepository = ReturnType<typeof createGoalRepository>;
