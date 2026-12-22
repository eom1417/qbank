import type { FacetsResponse, Standing } from '../../../../contracts/study-facets.js';
import type { StudyKind, StudyScope } from '../../../../contracts/study.js';
import type { Actor } from '../../identity/index.js';
import { fittingIds } from '../domain/selection.js';
import { readableStatuses } from '../domain/standing.js';
import type { StudyDeps } from './deps.js';
import { studyScopeOf } from './library-scope.js';
import { poolAndHistory } from './sessions.js';

const NO_FACETS: FacetsResponse = {
  editionYears: [],
  books: [],
  examYears: [],
  tags: [],
  untagged: 0,
};

/** The place picks the cascade applies; the rest of the scope bounds what it counts. */
const PICKS = new Set<string>([
  'editionYears',
  'sourceIds',
  'examYears',
  'systemTagIds',
  'tagIds',
  'categories',
  'untaggedOnly',
]);

/** The scope without its place picks (banks, marks, chosen questions), and the picks. */
function withoutPicks(scope: StudyScope) {
  const base = Object.fromEntries(
    Object.entries(scope).filter(([key]) => !PICKS.has(key)),
  ) as StudyScope;
  const { editionYears, sourceIds, examYears, systemTagIds } = scope;
  return { base, picks: { editionYears, sourceIds, examYears, systemTagIds } };
}

/** The questions a session of this kind could ask in the scope, or null for every one. */
async function kindIds(deps: StudyDeps, actor: Actor, scope: StudyScope, kind: StudyKind) {
  if (kind === 'random') return null;
  const { pool, history } = await poolAndHistory(deps, actor, scope, kind);
  return fittingIds(kind, pool, history, deps.clock.now());
}

/** What a facets request asks beyond the scope: the session kind and, in a browser, a status. */
interface Asked {
  kind?: StudyKind | undefined;
  status?: Standing | undefined;
}

/**
 * What the scope holds to filter by (M42, FLT-01), as one server-owned cascade: from the library
 * the learner may study (an invitation's books only), with the learner's own marks and the
 * session kind on the learner's own record, each dimension counted below the picks above it.
 * Studiable questions only, unless the owner's browser asks for another status.
 */
export async function facets(
  deps: StudyDeps,
  actor: Actor,
  scope: StudyScope,
  { kind = 'random', status = 'ready' }: Asked = {},
): Promise<FacetsResponse> {
  const { base, picks } = withoutPicks(scope);
  const { library, scope: open } = await studyScopeOf(deps, actor, base);
  const statuses = readableStatuses(status, library === actor.accountId);
  if (!open || statuses.length === 0) return NO_FACETS;
  const within = await kindIds(deps, actor, open, kind);
  const flaggedOnly = kind === 'flagged' || open.flaggedOnly === true;
  const filter = { ...open, flaggedOnly, statuses, markOwnerId: actor.accountId };
  return deps.questions.facetsOf(library, filter, picks, within);
}
