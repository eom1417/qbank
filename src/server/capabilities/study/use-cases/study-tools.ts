import type { HighlightsResponse, NewHighlightRequest } from '../../../../contracts/study-tools.js';
import { AppError, notFound } from '../../../platform/errors/index.js';
import { isId } from '../../../platform/ids.js';
import type { Actor } from '../../identity/index.js';
import { picturesBeforeReveal, type Snapshot } from '../../exam-rules/index.js';
import { fieldText, visibleField } from '../domain/highlight-fields.js';
import { audienceOf, solutionShown } from '../domain/session-view.js';
import type { StudyDeps } from './deps.js';
import { changeableNow, getItem, itemAt } from './items.js';

type ItemRef = { sessionId: string; position: number };

/** A learner keeps at most this many highlights on one question version. */
const MAX_HIGHLIGHTS = 200;

/**
 * The item as the learner's own highlights see it (STU-04): reached through the session, so an
 * account that may not study it (another account, a withdrawn invitation) gets the neutral 404.
 */
async function highlightView(deps: StudyDeps, actor: Actor, ref: ItemRef) {
  const { session, item } = await itemAt(deps, actor, ref.sessionId, ref.position);
  const snapshot = item.snapshot as Snapshot;
  const scope = item.question_id
    ? { ownerId: actor.accountId, questionId: item.question_id, version: snapshot.version }
    : null;
  const caseView = picturesBeforeReveal(snapshot, audienceOf(session)).case;
  const view = {
    snapshot,
    caseText: caseView?.text ?? null,
    solutionShown: solutionShown(session, item),
  };
  return { scope, view };
}

/** The learner's highlights on the item's question, on the version the item asks only. */
export async function listHighlights(
  deps: StudyDeps,
  actor: Actor,
  ref: ItemRef,
): Promise<HighlightsResponse> {
  const { scope, view } = await highlightView(deps, actor, ref);
  if (!scope) return { version: null, highlights: [] };
  const rows = await deps.tools.highlightsOf(scope);
  const highlights = rows.filter((h) => visibleField(h.field, view.solutionShown));
  return { version: scope.version, highlights };
}

/** Adds a highlight over text the learner sees now; the explanation only once it is shown. */
export async function addHighlight(
  deps: StudyDeps,
  actor: Actor,
  ref: ItemRef,
  request: NewHighlightRequest,
) {
  const { scope, view } = await highlightView(deps, actor, ref);
  if (!scope) throw notFound();
  const text = fieldText(view, request.field);
  if (!text.ok) throw new AppError('validation_failed', { field: text.reason });
  if (request.end > text.text.length) throw new AppError('validation_failed', { end: 'too_big' });
  if ((await deps.tools.highlightsOf(scope)).length >= MAX_HIGHLIGHTS)
    throw new AppError('validation_failed', { highlights: 'too_big' });
  await deps.tools.addHighlight({ ...scope, ...request, id: deps.newId() });
  return listHighlights(deps, actor, ref);
}

/** Removes one of the learner's own highlights on this item's question version. */
export async function removeHighlight(deps: StudyDeps, actor: Actor, ref: ItemRef, id: string) {
  const { scope } = await highlightView(deps, actor, ref);
  if (!scope || !isId(id) || !(await deps.tools.removeHighlight(scope, id))) throw notFound();
}

/**
 * Sets the options struck out on an item (STU-05): toggling one is sending the set without it.
 * A struck-out option that was the saved answer is cleared; once the item is answered or the
 * exam is over the set is read only. The question's options never change.
 */
export async function setEliminated(
  deps: StudyDeps,
  actor: Actor,
  ref: ItemRef,
  letters: string[],
) {
  const { session, item } = await itemAt(deps, actor, ref.sessionId, ref.position);
  if (item.answered_at !== null) throw new AppError('already_answered');
  if (!changeableNow(deps, session, item)) throw new AppError('question_locked');
  const known = new Set((item.snapshot as Snapshot).options.map((o) => o.letter));
  if (!letters.every((letter) => known.has(letter)))
    throw new AppError('validation_failed', { letters: 'invalid_value' });
  const struck = [...new Set(letters)].sort();
  const saved = item.chosen ?? [];
  const kept = saved.filter((letter) => !struck.includes(letter));
  const key = { ownerId: actor.accountId, sessionId: session.id, position: ref.position };
  const done = await deps.tools.setEliminated(
    key,
    struck,
    kept.length < saved.length ? kept : null,
  );
  if (!done) throw new AppError('already_answered');
  return getItem(deps, actor, ref.sessionId, ref.position);
}
