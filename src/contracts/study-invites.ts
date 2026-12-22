import { z } from 'zod';
import { Email } from './identity.js';
import { SCOPE_BANKS_MAX } from './study.js';

const EditionYears = z.array(z.number().int().min(1900).max(2100)).max(50);

/**
 * M43 (DEC-51): an owner invites one registered person by e-mail to study chosen banks, read
 * only, for a number of days. The person accepts while signed in with that e-mail.
 */
export const CreateInviteRequest = z.object({
  email: Email,
  bankIds: z.array(z.uuid()).min(1).max(20),
  days: z.number().int().min(1).max(365).default(30),
  /** BE-23: only the books of these edition years; empty means every book of the banks. */
  years: EditionYears.default([]),
});
export type CreateInviteRequest = z.infer<typeof CreateInviteRequest>;

/** The one-time code is shown to the owner this once (M49); only its hash is kept. */
export const InviteCreated = z.object({ id: z.uuid(), code: z.string() });

/** Accepting needs the code the owner handed over: the e-mail alone proves nothing (M49). */
export const AcceptInviteRequest = z.object({ code: z.string().trim().min(1).max(64) }).strict();

export const InviteStatus = z.enum(['pending', 'active', 'declined', 'revoked', 'expired']);
export type InviteStatus = z.infer<typeof InviteStatus>;

const InvitedBank = z.object({ id: z.uuid(), name: z.string() });

/** An invitation as its owner sees it: to whom, which banks, where it stands. */
export const SentInvite = z.object({
  id: z.uuid(),
  email: z.string(),
  banks: z.array(InvitedBank),
  status: InviteStatus,
  years: EditionYears,
  createdAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
});
export type SentInvite = z.infer<typeof SentInvite>;

/** An invitation as the invited person sees it: from whom, which banks, where it stands. */
export const ReceivedInvite = z.object({
  id: z.uuid(),
  ownerName: z.string(),
  banks: z.array(InvitedBank),
  status: InviteStatus,
  expiresAt: z.iso.datetime(),
});
export type ReceivedInvite = z.infer<typeof ReceivedInvite>;

export const InviteListResponse = z.object({
  sent: z.array(SentInvite),
  received: z.array(ReceivedInvite),
});
export type InviteListResponse = z.infer<typeof InviteListResponse>;

/** The books of a scope's banks one may study from, with their years (M42, M43). */
export const BooksRequest = z
  .object({ bankIds: z.array(z.uuid()).min(1).max(SCOPE_BANKS_MAX) })
  .strict();
export const BooksResponse = z.object({
  books: z.array(
    z.object({
      id: z.uuid(),
      bankId: z.uuid(),
      fileName: z.string(),
      editionYear: z.number().int().nullable(),
    }),
  ),
});
export type BooksResponse = z.infer<typeof BooksResponse>;
