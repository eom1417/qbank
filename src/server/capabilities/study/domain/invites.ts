import type { InviteStatus } from '../../../../contracts/study-invites.js';

/** What the rules read of an invitation (M43, DEC-51). */
export interface InviteState {
  owner_id: string;
  invitee_id: string | null;
  bank_ids: readonly string[];
  expires_at: Date;
  accepted_at: Date | null;
  declined_at: Date | null;
  revoked_at: Date | null;
  /** The book editions in scope (BE-23); absent or empty: every book of the banks. */
  years?: readonly number[];
}

/** Where an invitation stands: the owner's withdrawal and the person's refusal are final. */
export function inviteStatus(invite: InviteState, now: Date): InviteStatus {
  if (invite.revoked_at) return 'revoked';
  if (invite.declined_at) return 'declined';
  if (invite.expires_at.getTime() <= now.getTime()) return 'expired';
  return invite.accepted_at ? 'active' : 'pending';
}

/**
 * The owner whose library this scope studies through the account's live invitations, or null:
 * every bank must be in one active invitation of the same owner, accepted by this account.
 */
export function invitedOwnerOf(
  invites: readonly InviteState[],
  accountId: string,
  bankIds: readonly string[],
  now: Date,
): string | null {
  const live = invites.filter(
    (invite) => invite.invitee_id === accountId && inviteStatus(invite, now) === 'active',
  );
  const owners = new Set<string>();
  for (const bankId of bankIds) {
    const covering = live.filter((invite) => invite.bank_ids.includes(bankId));
    if (covering.length === 0) return null;
    covering.forEach((invite) => owners.add(invite.owner_id));
  }
  if (owners.size !== 1) return null;
  return [...owners][0] ?? null;
}

/**
 * The edition years of one bank the learner may study from the owner's live invitations
 * (BE-23): the years of every covering invitation together, or null for every book when one of
 * them names no year.
 */
export function invitedYearsOf(
  invites: readonly InviteState[],
  scope: { accountId: string; ownerId: string; bankId: string },
  now: Date,
): ReadonlySet<number> | null {
  const covering = invites.filter(
    (invite) =>
      invite.invitee_id === scope.accountId &&
      invite.owner_id === scope.ownerId &&
      invite.bank_ids.includes(scope.bankId) &&
      inviteStatus(invite, now) === 'active',
  );
  if (covering.some((invite) => (invite.years ?? []).length === 0)) return null;
  return new Set(covering.flatMap((invite) => invite.years ?? []));
}
