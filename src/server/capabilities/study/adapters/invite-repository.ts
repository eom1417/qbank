import type { Db } from '../../../platform/db/index.js';

export interface InviteRow {
  id: string;
  owner_id: string;
  email: string;
  invitee_id: string | null;
  bank_ids: string[];
  created_at: Date;
  expires_at: Date;
  accepted_at: Date | null;
  declined_at: Date | null;
  revoked_at: Date | null;
  code_hash: string | null;
  years: number[];
}

export interface NewInvite {
  id: string;
  ownerId: string;
  email: string;
  bankIds: readonly string[];
  now: Date;
  expiresAt: Date;
  codeHash: string;
  years: readonly number[];
}

type Decision = 'accepted_at' | 'declined_at';

/** The person's answer to a pending invitation; false when it was no longer pending. */
async function decide(
  db: Db,
  answer: { id: string; accountId: string; decision: Decision; now: Date },
) {
  const result = await db
    .updateTable('study_invite')
    .set({ invitee_id: answer.accountId, [answer.decision]: answer.now })
    .where('id', '=', answer.id)
    .where('invitee_id', 'is', null)
    .where('accepted_at', 'is', null)
    .where('declined_at', 'is', null)
    .where('revoked_at', 'is', null)
    .where('expires_at', '>', answer.now)
    .executeTakeFirst();
  return result.numUpdatedRows > 0n;
}

/** The owner withdraws an invitation; false when it is not theirs or already withdrawn. */
async function revoke(db: Db, id: string, ownerId: string, now: Date) {
  const result = await db
    .updateTable('study_invite')
    .set({ revoked_at: now })
    .where('id', '=', id)
    .where('owner_id', '=', ownerId)
    .where('revoked_at', 'is', null)
    .executeTakeFirst();
  return result.numUpdatedRows > 0n;
}

/** Invitations to study an owner's banks (M43, DEC-51); every write names who may make it. */
export function createInviteRepository(db: Db) {
  const all = () => db.selectFrom('study_invite').selectAll();
  return {
    async create(invite: NewInvite) {
      await db
        .insertInto('study_invite')
        .values({
          id: invite.id,
          owner_id: invite.ownerId,
          email: invite.email,
          bank_ids: [...invite.bankIds],
          created_at: invite.now,
          expires_at: invite.expiresAt,
          code_hash: invite.codeHash,
          years: [...invite.years],
        })
        .execute();
    },
    sentBy: (ownerId: string): Promise<InviteRow[]> =>
      all().where('owner_id', '=', ownerId).orderBy('created_at', 'desc').execute(),
    /** Invitations to this e-mail not yet bound, and those this account accepted. */
    receivedBy: (accountId: string, email: string): Promise<InviteRow[]> =>
      all()
        .where((eb) =>
          eb.or([
            eb('invitee_id', '=', accountId),
            eb.and([eb('email', '=', email), eb('invitee_id', 'is', null)]),
          ]),
        )
        .orderBy('created_at', 'desc')
        .execute(),
    find: (id: string): Promise<InviteRow | undefined> =>
      all().where('id', '=', id).executeTakeFirst(),
    decide: (id: string, accountId: string, decision: Decision, now: Date) =>
      decide(db, { id, accountId, decision, now }),
    revoke: (id: string, ownerId: string, now: Date) => revoke(db, id, ownerId, now),
    acceptedBy: (accountId: string): Promise<InviteRow[]> =>
      all().where('invitee_id', '=', accountId).where('accepted_at', 'is not', null).execute(),
  };
}

export type InviteRepository = ReturnType<typeof createInviteRepository>;
