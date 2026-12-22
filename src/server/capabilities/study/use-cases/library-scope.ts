import type { StudyScope } from '../../../../contracts/study.js';
import { notFound } from '../../../platform/errors/index.js';
import type { Actor } from '../../identity/index.js';
import { invitedOwnerOf, invitedYearsOf, inviteStatus } from '../domain/invites.js';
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

/**
 * The books of these banks the account may study from, and whose library they are (BE-23): all
 * of its own; of an invited library, those of the edition years its invitations name.
 */
export async function studyBooks(deps: StudyDeps, actor: Actor, bankIds: readonly string[]) {
  const library = await libraryOf(deps, actor, { bankIds: [...bankIds] });
  const books = await deps.questions.booksOf(library, bankIds);
  if (library === actor.accountId) return { library, books, all: true };
  const invites = await deps.invites.acceptedBy(actor.accountId);
  const now = deps.clock.now();
  const open = books.filter((book) => {
    const scope = { accountId: actor.accountId, ownerId: library, bankId: book.bankId };
    const years = invitedYearsOf(invites, scope, now);
    return years === null || (book.editionYear !== null && years.has(book.editionYear));
  });
  return { library, books: open, all: open.length === books.length };
}

/**
 * The scope as the account may study it (BE-23): unchanged on its own library or a whole-bank
 * invitation; otherwise narrowed to the open books, or null when none of the asked ones is open.
 */
export async function studyScopeOf<S extends Pick<StudyScope, 'bankIds' | 'sourceIds'>>(
  deps: StudyDeps,
  actor: Actor,
  scope: S,
): Promise<{ library: string; scope: S | null }> {
  const library = await libraryOf(deps, actor, scope);
  if (library === actor.accountId) return { library, scope };
  const { books, all } = await studyBooks(deps, actor, scope.bankIds);
  if (all) return { library, scope };
  const open = new Set(books.map((book) => book.id));
  const asked = scope.sourceIds?.length ? scope.sourceIds : [...open];
  const sourceIds = asked.filter((id) => open.has(id));
  return { library, scope: sourceIds.length > 0 ? { ...scope, sourceIds } : null };
}

/**
 * What the account may study of each library that invited it (M43), one scope per owner, within
 * its live invitations (banks still there, edition years); its own library is not among them.
 */
export async function invitedScopes(deps: StudyDeps, actor: Actor) {
  const now = deps.clock.now();
  const live = (await deps.invites.acceptedBy(actor.accountId)).filter(
    (invite) => inviteStatus(invite, now) === 'active',
  );
  const open = [];
  for (const owner of new Set(live.map((invite) => invite.owner_id))) {
    const named = new Set(live.filter((i) => i.owner_id === owner).flatMap((i) => i.bank_ids));
    const kept = await Promise.all([...named].map((id) => deps.ownsBank(owner, id)));
    const bankIds = [...named].filter((_, at) => kept[at]);
    if (bankIds.length === 0) continue;
    const scope: Pick<StudyScope, 'bankIds' | 'sourceIds'> = { bankIds };
    const allowed = await studyScopeOf(deps, actor, scope);
    if (allowed.scope) open.push({ library: allowed.library, scope: allowed.scope });
  }
  return open;
}
