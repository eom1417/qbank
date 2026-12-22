import { sql } from 'kysely';
import type { Db } from '../../../platform/db/index.js';

/**
 * D4 (CNT-01): voids the items asking these questions in every unfinished session that hold no
 * answer yet (no Tutor answer, no saved exam choice). Finished sessions are never touched, and
 * neither is an item already answered: how that one scores awaits the owner (REQUIREMENTS §6.5).
 * Returns how many items were voided.
 */
export async function voidOpenItems(
  db: Db,
  questionIds: readonly string[],
  reason: string,
  now: Date,
) {
  if (questionIds.length === 0) return 0;
  const result = await db
    .updateTable('study_item')
    .set({ voided_at: now, voided_reason: reason })
    .where('question_id', 'in', questionIds)
    .where('voided_at', 'is', null)
    .where('answered_at', 'is', null)
    .where(sql<boolean>`coalesce(cardinality(chosen), 0) = 0`)
    .where((eb) =>
      eb.exists(
        eb
          .selectFrom('study_session as s')
          .whereRef('s.id', '=', 'study_item.session_id')
          .where('s.status', '=', 'active')
          .select('s.id'),
      ),
    )
    .executeTakeFirst();
  return Number(result.numUpdatedRows);
}
