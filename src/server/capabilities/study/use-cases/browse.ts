import type { BrowseQuery, BrowseResponse } from '../../../../contracts/browse.js';
import { notFound } from '../../../platform/errors/index.js';
import type { Actor } from '../../identity/index.js';
import type { QuestionStatus } from '../../questions/index.js';
import { lastResultOf, sortedFor } from '../domain/browse-order.js';
import { stateOf } from '../domain/mastery.js';
import type { StudyDeps } from './deps.js';
import { BY_HISTORY } from './search.js';

const STATUSES: Record<BrowseQuery['status'], readonly QuestionStatus[]> = {
  any: ['detected', 'needs_review', 'eligible', 'excluded'],
  ready: ['eligible'],
  held: ['detected', 'needs_review'],
  excluded: ['excluded'],
};

/** The browser's history choices on the search's own definitions (FR-17-006). */
const HISTORY_KEY = { incorrect: 'wrong', never: 'unanswered', due: 'due' } as const;

/** Only the account's own banks are browsed; any other is the neutral not-found. */
async function ownAll(deps: StudyDeps, actor: Actor, bankIds: readonly string[]) {
  const own = await Promise.all(bankIds.map((id) => deps.ownsBank(actor.accountId, id)));
  if (!own.every(Boolean)) throw notFound();
}

/** The matches with the learner's state, narrowed by history, in the chosen order. */
async function ranked(deps: StudyDeps, actor: Actor, request: BrowseQuery) {
  const keys = await deps.questions.browseKeys(actor.accountId, {
    ...request.scope,
    statuses: STATUSES[request.status],
    text: request.q,
    noted: request.noted,
    markOwnerId: actor.accountId,
  });
  const history = await deps.sessions.attemptHistory(actor.accountId);
  const now = deps.clock.now();
  const all = keys.map((key) => ({ ...key, state: stateOf(history.get(key.id) ?? [], now) }));
  const test = request.history === 'any' ? null : BY_HISTORY[HISTORY_KEY[request.history]];
  const kept = test ? all.filter((row) => test(row.state)) : all;
  return sortedFor(kept, request.sort);
}

/**
 * The question browser (S-07, FR-17-001, FR-17-006): the account's questions matching every
 * filter, counted in full by the server, one bounded page at a time. Reading, never an attempt.
 */
export async function browse(
  deps: StudyDeps,
  actor: Actor,
  request: BrowseQuery,
): Promise<BrowseResponse> {
  await ownAll(deps, actor, request.scope.bankIds);
  const rows = await ranked(deps, actor, request);
  const page = rows.slice(request.offset, request.offset + request.limit);
  const details = new Map(
    (
      await deps.questions.browseDetails(
        actor.accountId,
        page.map((row) => row.id),
      )
    ).map((d) => [d.id, d]),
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
