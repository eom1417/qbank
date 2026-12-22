import type { Actor } from '../../identity/index.js';
import type { StudyDeps } from './deps.js';

/** What a session keeps of the banks it was started over, and whose library they are in. */
interface OverBanks {
  library_owner_id: string | null;
  scope: unknown;
}

export const bankIdsIn = (scope: unknown): string[] =>
  (scope as { bankIds?: string[] } | null)?.bankIds ?? [];

/**
 * The present names of a session's banks, for its title; a deleted bank has none, and a retry
 * session names none (it is over another session's questions). Each bank is looked up once.
 */
export function bankNamer(deps: StudyDeps, actor: Actor) {
  const names = new Map<string, Promise<string | null>>();
  const nameOf = (ownerId: string, bankId: string) => {
    const known = names.get(bankId) ?? deps.bankNameOf(ownerId, bankId);
    names.set(bankId, known);
    return known;
  };
  return async (session: OverBanks): Promise<string[]> => {
    const owner = session.library_owner_id ?? actor.accountId;
    const found = await Promise.all(bankIdsIn(session.scope).map((id) => nameOf(owner, id)));
    return found.filter((name) => name !== null);
  };
}
