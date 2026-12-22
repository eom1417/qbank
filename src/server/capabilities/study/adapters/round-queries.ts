import { sql } from 'kysely';
import type { Db } from '../../../platform/db/index.js';
import type { RoundKind } from '../../../platform/db/schema-study.js';

/** Which round, kind and period a member's session belongs to. */
export interface RoundPeriod {
  roundId: string;
  kind: RoundKind;
  period: string;
}

/** A member's own choices in a round (M51); a field left out keeps its value. */
export interface MemberChoices {
  shareFlags?: boolean | undefined;
  compare?: boolean | undefined;
}

export const choicesOf = (db: Db, roundId: string, accountId: string) =>
  db
    .selectFrom('study_round_member')
    .select(['share_flags', 'compare'])
    .where('round_id', '=', roundId)
    .where('account_id', '=', accountId)
    .executeTakeFirst();

export async function setChoices(
  db: Db,
  key: { roundId: string; accountId: string },
  choices: MemberChoices,
  now: Date,
) {
  const changed = {
    ...(choices.shareFlags === undefined ? {} : { share_flags: choices.shareFlags }),
    ...(choices.compare === undefined ? {} : { compare: choices.compare }),
  };
  await db
    .insertInto('study_round_member')
    .values({ round_id: key.roundId, account_id: key.accountId, ...changed, updated_at: now })
    .onConflict((oc) =>
      oc.columns(['round_id', 'account_id']).doUpdateSet({ ...changed, updated_at: now }),
    )
    .execute();
}

/**
 * Questions the given members gave the round by sharing (DEC-67): those they flagged, in the
 * library or while studying, or marked in an exam; or, for the weekly exam, answered wrongly.
 * Only from members who chose to share, never who.
 */
export async function sharedQuestions(
  db: Db,
  key: { roundId: string; accountIds: readonly string[] },
  which: 'flagged' | 'wrong',
) {
  if (key.accountIds.length === 0) return [];
  const rows = await db
    .selectFrom('study_round_member as m')
    .innerJoin('study_item as i', 'i.owner_id', 'm.account_id')
    .where('m.round_id', '=', key.roundId)
    .where('m.share_flags', '=', true)
    .where('m.account_id', 'in', key.accountIds)
    .where((eb) =>
      which === 'flagged'
        ? eb('i.flagged', '=', true)
        : eb.and([eb('i.answered_at', 'is not', null), eb('i.correct', '=', false)]),
    )
    .where('i.question_id', 'is not', null)
    .select('i.question_id')
    .distinct()
    .execute();
  const inSessions = rows.flatMap((r) => (r.question_id === null ? [] : [r.question_id]));
  const inLibrary = which === 'flagged' ? await libraryFlags(db, key) : [];
  return [...new Set([...inSessions, ...inLibrary])];
}

/** The questions the sharing members flagged (their own flag, FR-12-007), in any library. */
async function libraryFlags(db: Db, key: { roundId: string; accountIds: readonly string[] }) {
  const rows = await db
    .selectFrom('study_round_member as m')
    .innerJoin('question_mark as k', 'k.owner_id', 'm.account_id')
    .where('m.round_id', '=', key.roundId)
    .where('m.share_flags', '=', true)
    .where('m.account_id', 'in', key.accountIds)
    .where('k.flagged', '=', true)
    .select('k.question_id')
    .distinct()
    .execute();
  return rows.map((r) => r.question_id);
}

/** How many times the given members answered each question, in any session of theirs. */
export async function seenCounts(db: Db, accountIds: readonly string[]) {
  if (accountIds.length === 0) return new Map<string, number>();
  const rows = await db
    .selectFrom('study_item')
    .where('owner_id', 'in', accountIds)
    .where('answered_at', 'is not', null)
    .where('question_id', 'is not', null)
    .select((eb) => ['question_id', eb.fn.countAll<string>().as('n')])
    .groupBy('question_id')
    .execute();
  return new Map(rows.flatMap((r) => (r.question_id ? [[r.question_id, Number(r.n)]] : [])));
}

/** Every question of the round's weekly sets so far. */
export async function weeklyQuestionIds(db: Db, roundId: string) {
  const rows = await db
    .selectFrom('study_round_set')
    .select('question_ids')
    .where('round_id', '=', roundId)
    .where('kind', '=', 'weekly')
    .execute();
  return rows.flatMap((r) => r.question_ids);
}

const roundSessionsAt = (db: Db, at: RoundPeriod) =>
  db
    .selectFrom('study_round_session as rs')
    .leftJoin('study_round_member as m', (join) =>
      join.onRef('m.round_id', '=', 'rs.round_id').onRef('m.account_id', '=', 'rs.account_id'),
    )
    .where('rs.round_id', '=', at.roundId)
    .where('rs.kind', '=', at.kind)
    .where('rs.period', '=', at.period);

/** Whether each member who answered in the period consents to compare (no one else's choice). */
export async function answerersConsent(db: Db, at: RoundPeriod) {
  const rows = await roundSessionsAt(db, at)
    .where((eb) =>
      eb.exists(
        eb
          .selectFrom('study_item as i')
          .whereRef('i.session_id', '=', 'rs.session_id')
          .where('i.answered_at', 'is not', null)
          .select('i.position'),
      ),
    )
    .select(sql<boolean>`coalesce(m.compare, false)`.as('compare'))
    .execute();
  return rows.map((r) => r.compare);
}

/** How many of the session's items were voided (D4): they are out of its total. */
export const voidedCount =
  sql<string>`(select count(*) from study_item v where v.session_id = s.id and v.voided_at is not null)`.as(
    'voided',
  );

/** Each member's session of the period: finished or not, size, right answers, and consent. */
export const periodScores = (db: Db, at: RoundPeriod) =>
  roundSessionsAt(db, at)
    .innerJoin('study_session as s', 's.id', 'rs.session_id')
    .select([
      'rs.account_id',
      's.status',
      's.size',
      sql<boolean>`coalesce(m.compare, false)`.as('compare'),
      sql<string>`(select count(*) from study_item i where i.session_id = s.id and i.correct)`.as(
        'correct',
      ),
      voidedCount,
    ])
    .execute();
