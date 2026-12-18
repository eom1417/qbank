import type {
  MonthlyHistoryResponse,
  RoundKind,
  WeeklyReviewResponse,
} from '../../../../contracts/study-rounds.js';
import { AppError } from '../../../platform/errors/index.js';
import type { Actor } from '../../identity/index.js';
import type { Snapshot } from '../../exam-rules/index.js';
import { drawMonthly, drawWeekly } from '../domain/round-draw.js';
import type { RoundPeriod, RoundRow } from '../adapters/round-repository.js';
import type { StudyDeps } from './deps.js';
import { currentMembers, memberRound, periodsOf } from './rounds.js';
import { getSession, openSession } from './sessions.js';

/** Weekly answers' results show only when this many members answered: no one is singled out. */
const MIN_PARTICIPANTS = 3;
/** Fewer may compare when every member who answered agreed to (M51, DEC-53). */
const MIN_CONSENTING = 2;
const EXCERPT = 160;

const periodOf = (round: RoundRow, kind: RoundKind, now: Date): RoundPeriod => {
  const { week, month } = periodsOf(now);
  return { roundId: round.id, kind, period: kind === 'weekly' ? week : month };
};

/** A new draw for the period (M51): the week takes in shared flags, the month avoids the seen. */
async function drawSet(deps: StudyDeps, round: RoundRow, kind: RoundKind, poolIds: string[]) {
  const members = await currentMembers(deps, round);
  if (kind === 'weekly') {
    const shared = await deps.rounds.sharedFlags(round.id, members);
    return drawWeekly(poolIds, shared, round.weekly_size, deps.random);
  }
  const past = {
    weekly: await deps.rounds.weeklyQuestionIds(round.id),
    seen: await deps.rounds.seenCounts(members),
  };
  return drawMonthly(poolIds, past, round.monthly_size, deps.random);
}

/** The period's questions: drawn once from the owner's ready questions, the same for all. */
async function periodQuestions(deps: StudyDeps, round: RoundRow, at: RoundPeriod) {
  const pool = await deps.questions.studyPool(round.owner_id, { bankIds: round.bank_ids });
  const ids = pool.map((q) => q.id);
  const kept =
    (await deps.rounds.setOf(at)) ??
    (await deps.rounds.keepSet(at, await drawSet(deps, round, at.kind, ids), deps.clock.now()));
  const byId = new Map(pool.map((q) => [q.id, q]));
  return kept.flatMap((id) => byId.get(id) ?? []);
}

/** How many answers a weekly count needs: three, or two when every answerer consented. */
async function weeklyThreshold(deps: StudyDeps, at: RoundPeriod) {
  const consent = await deps.rounds.answerersConsent(at);
  return consent.length >= MIN_CONSENTING && consent.every(Boolean)
    ? MIN_CONSENTING
    : MIN_PARTICIPANTS;
}

/**
 * The member's session of this week's review (Tutor) or this month's assessment (a timed exam):
 * the one they have, or a new one over the period's set.
 */
export async function startRound(deps: StudyDeps, actor: Actor, id: string, kind: RoundKind) {
  const round = await memberRound(deps, actor, id);
  const at = periodOf(round, kind, deps.clock.now());
  const existing = await deps.rounds.sessionOf(at, actor.accountId);
  if (existing) return getSession(deps, actor, existing.session_id);
  const questions = await periodQuestions(deps, round, at);
  if (questions.length === 0) throw new AppError('not_enough_questions', { available: '0' });
  const sessionId = await openSession(deps, actor, {
    scope: { bankIds: round.bank_ids },
    mode: kind === 'weekly' ? 'tutor' : 'exam',
    kind: 'random',
    timing: { kind: 'total', seconds: round.monthly_minutes * 60 },
    picks: questions.map((q) => ({ q, reason: undefined })),
  });
  await deps.rounds.link(at, actor.accountId, sessionId);
  return getSession(deps, actor, sessionId);
}

/** The week's shared review: counts per question, after the viewer finished, with enough members. */
export async function weeklyReview(deps: StudyDeps, actor: Actor, id: string) {
  const round = await memberRound(deps, actor, id);
  const at = periodOf(round, 'weekly', deps.clock.now());
  const participants = await deps.rounds.participants(at);
  const base = { week: at.period, participants, questions: [] };
  const mine = await deps.rounds.sessionOf(at, actor.accountId);
  if (mine?.status !== 'finished')
    return { ...base, shown: 'finish_first' } as WeeklyReviewResponse;
  const results = await deps.rounds.periodResults(at);
  const answeredBy = Math.max(0, ...results.map((r) => Number(r.answered)));
  const needed = await weeklyThreshold(deps, at);
  if (answeredBy < needed) return { ...base, shown: 'too_few' } as WeeklyReviewResponse;
  const items = await deps.sessions.itemsOf(actor.accountId, mine.session_id);
  const questions = items.flatMap((item) => {
    const row = results.find((r) => r.question_id === item.question_id);
    if (!row || !item.question_id || Number(row.answered) < needed) return [];
    return [
      {
        questionId: item.question_id,
        excerpt: (item.snapshot as Snapshot).stem.slice(0, EXCERPT),
        answered: Number(row.answered),
        correct: Number(row.correct),
        mineCorrect: item.correct,
      },
    ];
  });
  return { ...base, shown: 'shown', questions } as WeeklyReviewResponse;
}

/** The member's own monthly assessments: right answers once submitted, never anyone else's. */
export async function monthlyHistory(
  deps: StudyDeps,
  actor: Actor,
  id: string,
): Promise<MonthlyHistoryResponse> {
  const round = await memberRound(deps, actor, id);
  const at = periodOf(round, 'monthly', deps.clock.now());
  const rows = await deps.rounds.memberScores(round.id, actor.accountId, 'monthly');
  return {
    month: at.period,
    months: rows.map((row) => ({
      month: row.period,
      finished: row.status === 'finished',
      correct: row.status === 'finished' ? Number(row.correct) : null,
      total: row.size,
    })),
  };
}
