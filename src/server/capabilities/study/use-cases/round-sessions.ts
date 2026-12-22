import type { RoundKind, WeeklyReviewResponse } from '../../../../contracts/study-rounds.js';
import { AppError } from '../../../platform/errors/index.js';
import type { Actor } from '../../identity/index.js';
import type { Snapshot } from '../../exam-rules/index.js';
import { drawMonthly, unionInPool } from '../domain/round-draw.js';
import type { RoundPeriod, RoundRow } from '../adapters/round-repository.js';
import type { StudyDeps } from './deps.js';
import { currentMembers, memberRound, periodOf } from './rounds.js';
import { getSession, openSession } from './sessions.js';

/** Weekly answers' results show only when this many members answered: no one is singled out. */
const MIN_PARTICIPANTS = 3;
/** Fewer may compare when every member who answered agreed to (M51, DEC-53). */
const MIN_CONSENTING = 2;
const EXCERPT = 160;

/**
 * A new draw for the period: the week's review is the union of the sharing members' flags, the
 * weekly exam adds their wrong answers (DEC-67); the month avoids what members have seen (M51).
 */
async function drawSet(deps: StudyDeps, round: RoundRow, kind: RoundKind, poolIds: string[]) {
  const members = await currentMembers(deps, round);
  if (kind !== 'monthly') {
    const key = { roundId: round.id, accountIds: members };
    const flagged = await deps.rounds.sharedQuestions(key, 'flagged');
    const wrong = kind === 'weekly_exam' ? await deps.rounds.sharedQuestions(key, 'wrong') : [];
    return unionInPool(poolIds, [...flagged, ...wrong]);
  }
  const past = {
    weekly: await deps.rounds.weeklyQuestionIds(round.id),
    seen: await deps.rounds.seenCounts(members),
  };
  return drawMonthly(poolIds, past, round.monthly_size, deps.random);
}

/** A first draw is kept for the period; an empty one is not, so later shares still count. */
async function drawAndKeep(deps: StudyDeps, round: RoundRow, at: RoundPeriod, ids: string[]) {
  const drawn = await drawSet(deps, round, at.kind, ids);
  return drawn.length === 0 ? [] : deps.rounds.keepSet(at, drawn, deps.clock.now());
}

/** The period's questions: drawn once from the owner's ready questions, the same for all. */
async function periodQuestions(deps: StudyDeps, round: RoundRow, at: RoundPeriod) {
  const pool = await deps.questions.studyPool(round.owner_id, { bankIds: round.bank_ids });
  const ids = pool.map((q) => q.id);
  const kept = (await deps.rounds.setOf(at)) ?? (await drawAndKeep(deps, round, at, ids));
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

/** The engine's longest total time for an exam (`ExamTiming`). */
const MAX_TOTAL_SECONDS = 6 * 3600;

/**
 * How long a timed round session runs: the month's minutes; the weekly exam, whose size is what
 * members shared, at the month's pace per question (DEC-67), within the engine's limits.
 */
function totalSeconds(round: RoundRow, kind: RoundKind, count: number) {
  const month = round.monthly_minutes * 60;
  if (kind !== 'weekly_exam') return month;
  const pace = Math.round(month / round.monthly_size);
  return Math.min(MAX_TOTAL_SECONDS, Math.max(60, pace * count));
}

/**
 * The member's session of this week's review (Tutor), this week's exam or this month's
 * assessment (timed exams): the one they have, or a new one over the period's set.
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
    timing: { kind: 'total', seconds: totalSeconds(round, kind, questions.length) },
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
