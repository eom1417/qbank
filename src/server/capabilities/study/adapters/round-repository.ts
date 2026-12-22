import { sql } from 'kysely';
import type { Db } from '../../../platform/db/index.js';
import type { RoundKind } from '../../../platform/db/schema-study.js';
import {
  answerersConsent,
  voidedCount,
  choicesOf,
  type MemberChoices,
  periodScores,
  type RoundPeriod,
  seenCounts,
  setChoices,
  sharedQuestions,
  weeklyQuestionIds,
} from './round-queries.js';

export type { MemberChoices, RoundPeriod } from './round-queries.js';

export interface NewRound {
  id: string;
  ownerId: string;
  name: string;
  bankIds: string[];
  weeklySize: number;
  monthlySize: number;
  monthlyMinutes: number;
  now: Date;
}

const rounds = (db: Db) =>
  db.selectFrom('study_round').selectAll().where('archived_at', 'is', null);

/** How the members did on each question of a period (counts only, never who). */
function periodResults(db: Db, at: RoundPeriod) {
  return db
    .selectFrom('study_round_session as rs')
    .innerJoin('study_item as i', 'i.session_id', 'rs.session_id')
    .where('rs.round_id', '=', at.roundId)
    .where('rs.kind', '=', at.kind)
    .where('rs.period', '=', at.period)
    .where('i.answered_at', 'is not', null)
    .where('i.question_id', 'is not', null)
    .select((eb) => [
      'i.question_id',
      eb.fn.countAll<string>().as('answered'),
      sql<string>`count(*) filter (where i.correct)`.as('correct'),
    ])
    .groupBy('i.question_id')
    .execute();
}

/** A member's sessions of one kind across periods, with their right answers once finished. */
function memberScores(db: Db, roundId: string, accountId: string, kind: RoundKind) {
  return db
    .selectFrom('study_round_session as rs')
    .innerJoin('study_session as s', 's.id', 'rs.session_id')
    .where('rs.round_id', '=', roundId)
    .where('rs.account_id', '=', accountId)
    .where('rs.kind', '=', kind)
    .select((eb) => [
      'rs.period',
      's.status',
      's.size',
      eb
        .selectFrom('study_item as i')
        .whereRef('i.session_id', '=', 's.id')
        .where('i.correct', '=', true)
        .select(eb.fn.countAll<string>().as('n'))
        .as('correct'),
      voidedCount,
    ])
    .orderBy('rs.period', 'desc')
    .execute();
}

async function createRound(db: Db, round: NewRound) {
  await db
    .insertInto('study_round')
    .values({
      id: round.id,
      owner_id: round.ownerId,
      name: round.name,
      bank_ids: round.bankIds,
      weekly_size: round.weeklySize,
      monthly_size: round.monthlySize,
      monthly_minutes: round.monthlyMinutes,
      created_at: round.now,
    })
    .execute();
}

const inPeriod = (at: RoundPeriod) => ({ round_id: at.roundId, kind: at.kind, period: at.period });

/** The period's kept set, if drawn. */
async function setOf(db: Db, at: RoundPeriod) {
  const kept = await db
    .selectFrom('study_round_set')
    .select('question_ids')
    .where('round_id', '=', at.roundId)
    .where('kind', '=', at.kind)
    .where('period', '=', at.period)
    .executeTakeFirst();
  return kept?.question_ids;
}

/** The period's set; the first draw is kept, a later one is ignored. */
async function keepSet(db: Db, at: RoundPeriod, questionIds: string[], now: Date) {
  await db
    .insertInto('study_round_set')
    .values({ ...inPeriod(at), question_ids: questionIds, created_at: now })
    .onConflict((oc) => oc.columns(['round_id', 'kind', 'period']).doNothing())
    .execute();
  return (await setOf(db, at)) ?? questionIds;
}

const sessionOf = (db: Db, at: RoundPeriod, accountId: string) =>
  db
    .selectFrom('study_round_session as rs')
    .innerJoin('study_session as s', 's.id', 'rs.session_id')
    .select(['rs.session_id', 's.status'])
    .where('rs.round_id', '=', at.roundId)
    .where('rs.kind', '=', at.kind)
    .where('rs.period', '=', at.period)
    .where('rs.account_id', '=', accountId)
    .executeTakeFirst();

async function participants(db: Db, at: RoundPeriod) {
  const row = await db
    .selectFrom('study_round_session')
    .select((eb) => eb.fn.countAll<string>().as('n'))
    .where('round_id', '=', at.roundId)
    .where('kind', '=', at.kind)
    .where('period', '=', at.period)
    .executeTakeFirstOrThrow();
  return Number(row.n);
}

/** Study rounds (M45–M46, M51, DEC-53): the round, its sets, members' sessions and choices. */
export function createRoundRepository(db: Db) {
  return {
    create: (round: NewRound) => createRound(db, round),
    find: (id: string) => rounds(db).where('id', '=', id).executeTakeFirst(),
    ofOwners: (ownerIds: readonly string[]) =>
      ownerIds.length === 0
        ? Promise.resolve([])
        : rounds(db).where('owner_id', 'in', ownerIds).orderBy('created_at').execute(),
    async archive(ownerId: string, id: string, now: Date) {
      const result = await db
        .updateTable('study_round')
        .set({ archived_at: now })
        .where('id', '=', id)
        .where('owner_id', '=', ownerId)
        .where('archived_at', 'is', null)
        .executeTakeFirst();
      return result.numUpdatedRows > 0n;
    },
    setOf: (at: RoundPeriod) => setOf(db, at),
    keepSet: (at: RoundPeriod, questionIds: string[], now: Date) =>
      keepSet(db, at, questionIds, now),
    sessionOf: (at: RoundPeriod, accountId: string) => sessionOf(db, at, accountId),
    async link(at: RoundPeriod, accountId: string, sessionId: string) {
      await db
        .insertInto('study_round_session')
        .values({ ...inPeriod(at), account_id: accountId, session_id: sessionId })
        .execute();
    },
    participants: (at: RoundPeriod) => participants(db, at),
    periodResults: (at: RoundPeriod) => periodResults(db, at),
    memberScores: (roundId: string, accountId: string, kind: RoundKind) =>
      memberScores(db, roundId, accountId, kind),
    choicesOf: (roundId: string, accountId: string) => choicesOf(db, roundId, accountId),
    setChoices: (key: { roundId: string; accountId: string }, choices: MemberChoices, now: Date) =>
      setChoices(db, key, choices, now),
    sharedQuestions: (
      key: { roundId: string; accountIds: readonly string[] },
      which: 'flagged' | 'wrong',
    ) => sharedQuestions(db, key, which),
    seenCounts: (accountIds: readonly string[]) => seenCounts(db, accountIds),
    weeklyQuestionIds: (roundId: string) => weeklyQuestionIds(db, roundId),
    answerersConsent: (at: RoundPeriod) => answerersConsent(db, at),
    periodScores: (at: RoundPeriod) => periodScores(db, at),
  };
}

export type RoundRepository = ReturnType<typeof createRoundRepository>;
export type RoundRow = NonNullable<Awaited<ReturnType<RoundRepository['find']>>>;
