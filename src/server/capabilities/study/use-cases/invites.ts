import type {
  CreateInviteRequest,
  InviteListResponse,
  ReceivedInvite,
  SentInvite,
} from '../../../../contracts/study-invites.js';
import { AppError, notFound } from '../../../platform/errors/index.js';
import { isId } from '../../../platform/ids.js';
import type { Actor } from '../../identity/index.js';
import { inviteCodeHash, newInviteCode, sameInviteCode } from '../adapters/invite-code.js';
import type { InviteRow } from '../adapters/invite-repository.js';
import { inviteStatus } from '../domain/invites.js';
import type { StudyDeps } from './deps.js';

const DAY_MS = 24 * 60 * 60 * 1000;

const emailOf = async (deps: StudyDeps, accountId: string) =>
  (await deps.contactsOf([accountId])).get(accountId)?.email.toLowerCase() ?? '';

/**
 * The owner invites one e-mail to study some of their own banks (M43, DEC-51), and gets the
 * one-time code to hand over, shown this once (M49).
 */
export async function createInvite(deps: StudyDeps, actor: Actor, request: CreateInviteRequest) {
  for (const bankId of request.bankIds)
    if (!(await deps.ownsBank(actor.accountId, bankId))) throw notFound();
  if (request.email === (await emailOf(deps, actor.accountId)))
    throw new AppError('validation_failed', { email: 'own_email' });
  const now = deps.clock.now();
  const id = deps.newId();
  const code = newInviteCode();
  await deps.invites.create({
    id,
    ownerId: actor.accountId,
    email: request.email,
    bankIds: [...new Set(request.bankIds)],
    now,
    expiresAt: new Date(now.getTime() + request.days * DAY_MS),
    codeHash: inviteCodeHash(code),
    years: [...new Set(request.years)].sort((a, b) => a - b),
  });
  return { id, code };
}

/** The invitation's banks that still exist, by name; a deleted bank is simply gone. */
async function banksOf(deps: StudyDeps, invite: InviteRow) {
  const named = await Promise.all(
    invite.bank_ids.map(async (id) => ({ id, name: await deps.bankNameOf(invite.owner_id, id) })),
  );
  return named.flatMap((bank) => (bank.name === null ? [] : [{ id: bank.id, name: bank.name }]));
}

async function sentView(deps: StudyDeps, invite: InviteRow, now: Date): Promise<SentInvite> {
  return {
    id: invite.id,
    email: invite.email,
    banks: await banksOf(deps, invite),
    status: inviteStatus(invite, now),
    years: invite.years,
    createdAt: invite.created_at.toISOString(),
    expiresAt: invite.expires_at.toISOString(),
  };
}

async function receivedViews(deps: StudyDeps, invites: readonly InviteRow[], now: Date) {
  const owners = await deps.contactsOf([...new Set(invites.map((invite) => invite.owner_id))]);
  return Promise.all(
    invites.map(async (invite): Promise<ReceivedInvite> => ({
      id: invite.id,
      ownerName: owners.get(invite.owner_id)?.displayName ?? '',
      banks: await banksOf(deps, invite),
      status: inviteStatus(invite, now),
      expiresAt: invite.expires_at.toISOString(),
    })),
  );
}

/** What the account sent and what it was sent, each with where it stands. */
export async function listInvites(deps: StudyDeps, actor: Actor): Promise<InviteListResponse> {
  const now = deps.clock.now();
  const sent = await deps.invites.sentBy(actor.accountId);
  const email = await emailOf(deps, actor.accountId);
  const received = await deps.invites.receivedBy(actor.accountId, email);
  return {
    sent: await Promise.all(sent.map((invite) => sentView(deps, invite, now))),
    received: await receivedViews(deps, received, now),
  };
}

/**
 * The invited person accepts, with the owner's one-time code, or declines, signed in with the
 * invited e-mail. Anyone else, a wrong code, or an invitation no longer pending, gets the neutral
 * not-found.
 */
export async function answerInvite(
  deps: StudyDeps,
  actor: Actor,
  id: string,
  answer: { accept: true; code: string } | { accept: false },
) {
  const invite = isId(id) ? await deps.invites.find(id) : undefined;
  if (!invite || invite.email !== (await emailOf(deps, actor.accountId))) throw notFound();
  if (answer.accept && !sameInviteCode(answer.code, invite.code_hash)) throw notFound();
  const decision = answer.accept ? 'accepted_at' : 'declined_at';
  if (!(await deps.invites.decide(id, actor.accountId, decision, deps.clock.now())))
    throw notFound();
}

/** The owner withdraws an invitation at once: no new session starts from it. */
export async function revokeInvite(deps: StudyDeps, actor: Actor, id: string) {
  if (!isId(id) || !(await deps.invites.revoke(id, actor.accountId, deps.clock.now())))
    throw notFound();
}
