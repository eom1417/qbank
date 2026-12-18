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
