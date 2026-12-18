import type { StudyScope } from '../../../../contracts/study.js';
import { notFound } from '../../../platform/errors/index.js';
import type { Actor } from '../../identity/index.js';
import { invitedOwnerOf } from '../domain/invites.js';
import type { StudyDeps } from './deps.js';

/**
 * Whose library a scope studies (M43, DEC-51): the account's own banks, or banks one owner
 * invited it to and it accepted, still live and still the owner's. Anything else is the neutral
 * not-found: a person not invited never learns the banks exist.
 */
export async function libraryOf(deps: StudyDeps, actor: Actor, scope: Pick<StudyScope, 'bankIds'>) {
  const own = await Promise.all(scope.bankIds.map((id) => deps.ownsBank(actor.accountId, id)));
  if (own.every(Boolean)) return actor.accountId;
  const invites = await deps.invites.acceptedBy(actor.accountId);
  const owner = invitedOwnerOf(invites, actor.accountId, scope.bankIds, deps.clock.now());
  if (owner === null) throw notFound();
  for (const bankId of scope.bankIds) if (!(await deps.ownsBank(owner, bankId))) throw notFound();
  return owner;
}

/**
 * Whether a session on another owner's library is still open to the learner (M51, §25): the
 * invitation that let it start must still be accepted, live and cover its banks. A withdrawn or
 * expired invitation ends every session on it at once.
 */
export async function stillInvited(
  deps: StudyDeps,
  actor: Actor,
  session: { library_owner_id: string | null; scope: unknown },
) {
  const owner = session.library_owner_id;
  if (owner === null || owner === actor.accountId) return true;
  const bankIds = (session.scope as Partial<StudyScope> | null)?.bankIds ?? [];
  if (bankIds.length === 0) return false;
  try {
    return (await libraryOf(deps, actor, { bankIds })) === owner;
  } catch {
    return false;
  }
}
