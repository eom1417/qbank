import { sql } from 'kysely';
import type { Db } from '../../../platform/db/index.js';

/**
 * Every time a question was asked and left unanswered in a session the owner finished, and when
 * it ended. Withdrawn questions (D4) were not left by the learner.
 */
export async function leftUnanswered(db: Db, ownerId: string) {
  const rows = await db
    .selectFrom('study_item as i')
    .innerJoin('study_session as s', 's.id', 'i.session_id')
    .select(['i.question_id', 's.finished_at', 's.updated_at'])
    .where('i.owner_id', '=', ownerId)
    .where('s.status', '=', 'finished')
    .where('i.answered_at', 'is', null)
    .where('i.voided_at', 'is', null)
    .where('i.question_id', 'is not', null)
    .execute();
  return rows.map((r) => ({
    questionId: r.question_id as string,
    at: r.finished_at ?? r.updated_at,
  }));
}

/**
 * The owner's attempts at a question, newest first: graded, or left unanswered in a finished
 * session. One in a session still open and ungraded (a running exam) tells nothing yet.
 */
export async function attemptsAt(db: Db, ownerId: string, questionId: string) {
  return db
    .selectFrom('study_item as i')
    .innerJoin('study_session as s', 's.id', 'i.session_id')
    .select(['i.session_id', 'i.position', 'i.correct', 's.mode', 's.kind', 's.scope'])
    .select(['s.library_owner_id'])
    .select(sql<Date>`coalesce(i.answered_at, s.finished_at, s.updated_at)`.as('at'))
    .where('i.owner_id', '=', ownerId)
    .where('i.question_id', '=', questionId)
    .where('i.voided_at', 'is', null)
    .where((eb) => eb.or([eb('s.status', '=', 'finished'), eb('i.correct', 'is not', null)]))
    .orderBy('at', 'desc')
    .execute();
}
