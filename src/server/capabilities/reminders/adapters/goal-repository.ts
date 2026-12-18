import type { Db } from '../../../platform/db/index.js';

/** Weekly goals (M44, DEC-52); each read or write names its owner. */
export function createGoalRepository(db: Db) {
  return {
    goalOf: (ownerId: string) =>
      db.selectFrom('weekly_goal').selectAll().where('owner_id', '=', ownerId).executeTakeFirst(),
    async setGoal(ownerId: string, questions: number, now: Date) {
      await db
        .insertInto('weekly_goal')
        .values({ owner_id: ownerId, questions, updated_at: now })
        .onConflict((oc) => oc.column('owner_id').doUpdateSet({ questions, updated_at: now }))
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
    async markReminded(ownerId: string, week: string) {
      await db
        .updateTable('weekly_goal')
        .set({ reminded_week: week })
        .where('owner_id', '=', ownerId)
        .execute();
    },
  };
}

export type GoalRepository = ReturnType<typeof createGoalRepository>;
