import type { BrowseQuery, BrowseResponse } from '../../../../contracts/browse.js';
import type { Actor } from '../../identity/index.js';
import { lastResultOf, sortedFor } from '../domain/browse-order.js';
import { stateOf } from '../domain/mastery.js';
import { readableStatuses } from '../domain/standing.js';
import type { StudyDeps } from './deps.js';
import { studyScopeOf } from './library-scope.js';
import { BY_HISTORY } from './search.js';

/** The browser's history choices on the search's own definitions (FR-17-006). */
const HISTORY_KEY = { incorrect: 'wrong', never: 'unanswered', due: 'due' } as const;

/**
 * Whose questions the browser reads and which statuses it may show (M43, DEC-51): all of the
 * account's own; of a library shared with it, only the studiable ones of the books its
 * invitation opens (`studyScopeOf`), never held or excluded ones. Anything else is not-found.
 */
async function readable(deps: StudyDeps, actor: Actor, request: BrowseQuery) {
  const { library, scope } = await studyScopeOf(deps, actor, request.scope);
  const statuses = readableStatuses(request.status, library === actor.accountId);
  return { library, scope: statuses.length > 0 ? scope : null, statuses };
}

type Readable = Awaited<ReturnType<typeof readable>> & { scope: BrowseQuery['scope'] };

/** The matches with the learner's state, narrowed by history, in the chosen order. */
async function ranked(deps: StudyDeps, actor: Actor, request: BrowseQuery, at: Readable) {
  const keys = await deps.questions.browseKeys(at.library, {
    ...at.scope,
    statuses: at.statuses,
    text: request.q,
    noted: request.noted,
    markOwnerId: actor.accountId,
    noteOwnerId: actor.accountId,
  });
  const history = await deps.sessions.attemptHistory(actor.accountId);
  const now = deps.clock.now();
  const all = keys.map((key) => ({ ...key, state: stateOf(history.get(key.id) ?? [], now) }));
  const test = request.history === 'any' ? null : BY_HISTORY[HISTORY_KEY[request.history]];
  const kept = test ? all.filter((row) => test(row.state)) : all;
  return sortedFor(kept, request.sort);
}

/**
 * The question browser (S-07, FR-17-001, FR-17-006): the account's questions, or those of a
 * library shared with it read-only (M43), matching every filter, counted in full by the server,
 * one bounded page at a time, with the reader's own marks and notes. Never an attempt.
 */
export async function browse(
  deps: StudyDeps,
  actor: Actor,
  request: BrowseQuery,
): Promise<BrowseResponse> {
  const at = await readable(deps, actor, request);
  if (at.scope === null) return { total: 0, results: [] };
  const rows = await ranked(deps, actor, request, { ...at, scope: at.scope });
  const page = rows.slice(request.offset, request.offset + request.limit);
  const ids = page.map((row) => row.id);
  const details = new Map(
    (await deps.questions.browseDetails(at.library, ids, actor.accountId)).map((d) => [d.id, d]),
  );
  return {
    total: rows.length,
    results: page.flatMap((row) => {
      const found = details.get(row.id);
      if (!found) return [];
      const { state, ...key } = row;
      return [{ ...found, ...key, last: lastResultOf(state) }];
    }),
  };
}
