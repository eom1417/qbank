import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * The one-time code that binds an invitation to the person the owner gave it to (M49): the
 * e-mail alone proves nothing where sign-in is by password. 72 random bits, easy to copy.
 */
export const newInviteCode = (): string => randomBytes(9).toString('base64url');

export const inviteCodeHash = (code: string): string =>
  createHash('sha256').update(code.trim()).digest('hex');

/** Whether the presented code is the invitation's, compared in constant time. */
export function sameInviteCode(presented: string, hash: string | null): boolean {
  if (hash === null) return false;
  return timingSafeEqual(Buffer.from(inviteCodeHash(presented)), Buffer.from(hash));
}
