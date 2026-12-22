import type {
  CreateRoundRequest,
  RoundKind,
  RoundSummary,
} from '../../../../contracts/study-rounds.js';
import { monthKeyOf, weekKeyOf } from '../../../platform/calendar.js';
import { notFound } from '../../../platform/errors/index.js';
import { isId } from '../../../platform/ids.js';
import type { Actor } from '../../identity/index.js';
import type { RoundPeriod, RoundRow } from '../adapters/round-repository.js';
import type { StudyDeps } from './deps.js';
import { libraryOf } from './library-scope.js';

/** The owner sets up a round over their own banks (M45–M46, DEC-53). */
export async function createRound(deps: StudyDeps, actor: Actor, request: CreateRoundRequest) {
  for (const bankId of request.bankIds)
    if (!(await deps.ownsBank(actor.accountId, bankId))) throw notFound();
  const id = deps.newId();
  await deps.rounds.create({
    id,
    ownerId: actor.accountId,
    name: request.name,
    bankIds: [...new Set(request.bankIds)],
    weeklySize: request.weeklySize,
    monthlySize: request.monthlySize,
    monthlyMinutes: request.monthlyMinutes,
    now: deps.clock.now(),
  });
  return id;
}

/** Whether the account may take part: the owner, or invited to every bank of the round, live. */
async function isMember(deps: StudyDeps, actor: Actor, round: RoundRow) {
  if (round.owner_id === actor.accountId) return true;
  try {
    return (await libraryOf(deps, actor, { bankIds: round.bank_ids })) === round.owner_id;
  } catch {
    return false;
  }
}

/**
 * The round's members now (M51): the owner and every account that accepted a live invitation
 * of theirs and may still take part.
 */
export async function currentMembers(deps: StudyDeps, round: RoundRow) {
  const now = deps.clock.now();
  const invites = await deps.invites.sentBy(round.owner_id);
  const invited = invites.flatMap((i) =>
    i.invitee_id && i.accepted_at && !i.revoked_at && i.expires_at > now ? [i.invitee_id] : [],
  );
  const members = [round.owner_id];
  for (const accountId of new Set(invited))
    if (accountId !== round.owner_id && (await isMember(deps, { accountId }, round)))
      members.push(accountId);
  return members;
}

/** A live round the account takes part in; anything else is the neutral not-found. */
export async function memberRound(deps: StudyDeps, actor: Actor, id: string) {
  const round = isId(id) ? await deps.rounds.find(id) : undefined;
  if (!round || !(await isMember(deps, actor, round))) throw notFound();
  return round;
}

/** The periods a round runs in now: this week (its Monday) and this month, UTC. */
const periodsOf = (now: Date) => ({ week: weekKeyOf(now), month: monthKeyOf(now) });

/** Which period a kind runs in now: the monthly assessment a month, the others a week. */
export const periodOf = (round: RoundRow, kind: RoundKind, now: Date): RoundPeriod => {
  const { week, month } = periodsOf(now);
  return { roundId: round.id, kind, period: kind === 'monthly' ? month : week };
};

async function mySession(
  deps: StudyDeps,
  actor: Actor,
  at: Parameters<StudyDeps['rounds']['sessionOf']>[0],
) {
  const row = await deps.rounds.sessionOf(at, actor.accountId);
  return row ? { sessionId: row.session_id, finished: row.status === 'finished' } : null;
}

async function summaryOf(deps: StudyDeps, actor: Actor, round: RoundRow): Promise<RoundSummary> {
  const { week, month } = periodsOf(deps.clock.now());
  const owner = (await deps.contactsOf([round.owner_id])).get(round.owner_id);
  const named = await Promise.all(
    round.bank_ids.map(async (id) => ({ id, name: await deps.bankNameOf(round.owner_id, id) })),
  );
  return {
    id: round.id,
    name: round.name,
    mine: round.owner_id === actor.accountId,
    ownerName: owner?.displayName ?? '',
    banks: named.flatMap((b) => (b.name === null ? [] : [{ id: b.id, name: b.name }])),
    weeklySize: round.weekly_size,
    monthlySize: round.monthly_size,
    monthlyMinutes: round.monthly_minutes,
    week,
    month,
    weekly: await mySession(deps, actor, { roundId: round.id, kind: 'weekly', period: week }),
    monthly: await mySession(deps, actor, { roundId: round.id, kind: 'monthly', period: month }),
    weeklyExam: await mySession(deps, actor, {
      roundId: round.id,
      kind: 'weekly_exam',
      period: week,
    }),
  };
}

/** The account's own rounds and those of owners who invited it, where it may take part. */
export async function listRounds(deps: StudyDeps, actor: Actor) {
  const now = deps.clock.now();
  const invites = await deps.invites.acceptedBy(actor.accountId);
  const owners = invites.filter((i) => !i.revoked_at && i.expires_at > now).map((i) => i.owner_id);
  const all = await deps.rounds.ofOwners([...new Set([actor.accountId, ...owners])]);
  const mine = [];
  for (const round of all) if (await isMember(deps, actor, round)) mine.push(round);
  return { rounds: await Promise.all(mine.map((round) => summaryOf(deps, actor, round))) };
}

/** The owner ends a round: no new sessions; past ones stay in each member's record. */
export async function archiveRound(deps: StudyDeps, actor: Actor, id: string) {
  if (!isId(id) || !(await deps.rounds.archive(actor.accountId, id, deps.clock.now())))
    throw notFound();
}
