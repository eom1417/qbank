import type {
  MonthlyCompareResponse,
  MonthlyHistoryResponse,
  RoundChoices,
  RoundKind,
  UpdateRoundChoicesRequest,
  WeeklyExamCompareResponse,
  WeeklyExamHistoryResponse,
} from '../../../../contracts/study-rounds.js';
import type { Actor } from '../../identity/index.js';
import type { StudyDeps } from './deps.js';
import { currentMembers, memberRound, periodOf } from './rounds.js';

/** A monthly comparison needs at least this many consenting members who submitted. */
const MIN_COMPARED = 2;

/** The member's own choices in the round (M51); both off until they choose. */
export async function myChoices(deps: StudyDeps, actor: Actor, id: string): Promise<RoundChoices> {
  const round = await memberRound(deps, actor, id);
  const row = await deps.rounds.choicesOf(round.id, actor.accountId);
  return { shareFlags: row?.share_flags ?? false, compare: row?.compare ?? false };
}

export async function updateMyChoices(
  deps: StudyDeps,
  actor: Actor,
  id: string,
  choices: UpdateRoundChoicesRequest,
) {
  const round = await memberRound(deps, actor, id);
  const key = { roundId: round.id, accountId: actor.accountId };
  await deps.rounds.setChoices(key, choices, deps.clock.now());
  return myChoices(deps, actor, id);
}

type ExamKind = Exclude<RoundKind, 'weekly'>;

/** The member's own timed sessions of one kind, period by period; never anyone else's. */
async function ownScores(deps: StudyDeps, actor: Actor, id: string, kind: ExamKind) {
  const round = await memberRound(deps, actor, id);
  const at = periodOf(round, kind, deps.clock.now());
  const rows = await deps.rounds.memberScores(round.id, actor.accountId, kind);
  return {
    period: at.period,
    rows: rows.map((row) => ({
      period: row.period,
      finished: row.status === 'finished',
      correct: row.status === 'finished' ? Number(row.correct) : null,
      total: row.size - Number(row.voided),
    })),
  };
}

/** The member's own monthly assessments: right answers once submitted (M46). */
export async function monthlyHistory(
  deps: StudyDeps,
  actor: Actor,
  id: string,
): Promise<MonthlyHistoryResponse> {
  const { period, rows } = await ownScores(deps, actor, id, 'monthly');
  return {
    month: period,
    months: rows.map(({ period: month, ...score }) => ({ month, ...score })),
  };
}

/** The member's own weekly exams, week by week (DEC-67). */
export async function weeklyExamHistory(
  deps: StudyDeps,
  actor: Actor,
  id: string,
): Promise<WeeklyExamHistoryResponse> {
  const { period, rows } = await ownScores(deps, actor, id, 'weekly_exam');
  return { week: period, weeks: rows.map(({ period: week, ...score }) => ({ week, ...score })) };
}

/**
 * This period's scores among the current members who submitted it and consented to compare,
 * for one of them, with no names; otherwise nothing is shared (M51; DEC-67 for the weekly exam).
 */
async function compareScores(deps: StudyDeps, actor: Actor, id: string, kind: ExamKind) {
  const round = await memberRound(deps, actor, id);
  const at = periodOf(round, kind, deps.clock.now());
  const members = new Set(await currentMembers(deps, round));
  const rows = await deps.rounds.periodScores(at);
  const shared = rows
    .filter((r) => r.status === 'finished' && r.compare && members.has(r.account_id))
    .map((r) => ({
      accountId: r.account_id,
      correct: Number(r.correct),
      total: r.size - Number(r.voided),
    }));
  const mine = shared.find((r) => r.accountId === actor.accountId);
  if (!mine || shared.length < MIN_COMPARED) return null;
  const others = shared
    .filter((r) => r !== mine)
    .map(({ correct, total }) => ({ correct, total }))
    .sort((a, b) => b.correct - a.correct || b.total - a.total);
  return { period: at.period, mine: { correct: mine.correct, total: mine.total }, others };
}

export async function monthlyCompare(
  deps: StudyDeps,
  actor: Actor,
  id: string,
): Promise<MonthlyCompareResponse> {
  const shown = await compareScores(deps, actor, id, 'monthly');
  if (!shown) return { shown: 'not_shared' };
  return { shown: 'shown', month: shown.period, mine: shown.mine, others: shown.others };
}

export async function weeklyExamCompare(
  deps: StudyDeps,
  actor: Actor,
  id: string,
): Promise<WeeklyExamCompareResponse> {
  const shown = await compareScores(deps, actor, id, 'weekly_exam');
  if (!shown) return { shown: 'not_shared' };
  return { shown: 'shown', week: shown.period, mine: shown.mine, others: shown.others };
}
