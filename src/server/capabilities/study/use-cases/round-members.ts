import type {
  MonthlyCompareResponse,
  RoundChoices,
  UpdateRoundChoicesRequest,
} from '../../../../contracts/study-rounds.js';
import type { Actor } from '../../identity/index.js';
import type { StudyDeps } from './deps.js';
import { currentMembers, memberRound, periodsOf } from './rounds.js';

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

/**
 * This month's assessment scores among the current members who submitted it and consented to
 * compare, for one of them, with no names; otherwise nothing is shared.
 */
export async function monthlyCompare(
  deps: StudyDeps,
  actor: Actor,
  id: string,
): Promise<MonthlyCompareResponse> {
  const round = await memberRound(deps, actor, id);
  const month = periodsOf(deps.clock.now()).month;
  const members = new Set(await currentMembers(deps, round));
  const rows = await deps.rounds.periodScores({
    roundId: round.id,
    kind: 'monthly',
    period: month,
  });
  const shared = rows
    .filter((r) => r.status === 'finished' && r.compare && members.has(r.account_id))
    .map((r) => ({ accountId: r.account_id, correct: Number(r.correct), total: r.size }));
  const mine = shared.find((r) => r.accountId === actor.accountId);
  if (!mine || shared.length < MIN_COMPARED) return { shown: 'not_shared' };
  const others = shared
    .filter((r) => r !== mine)
    .map(({ correct, total }) => ({ correct, total }))
    .sort((a, b) => b.correct - a.correct || b.total - a.total);
  return { shown: 'shown', month, mine: { correct: mine.correct, total: mine.total }, others };
}
