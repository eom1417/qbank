import {
  HighlightColor,
  type HighlightChangeRequest,
  type HighlightsResponse,
  type NewHighlightRequest,
} from '../../../../contracts/study-tools.js';
import { AppError, notFound } from '../../../platform/errors/index.js';
import { isId } from '../../../platform/ids.js';
import type { Actor } from '../../identity/index.js';
import { picturesBeforeReveal, type Snapshot } from '../../exam-rules/index.js';
import { fieldText, visibleField, type FieldView } from '../domain/highlight-fields.js';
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
  const highlights = rows
    .filter((h) => visibleField(h.field, view.solutionShown))
    .map((h) => ({ ...h, color: HighlightColor.catch('yellow').parse(h.color) }));
  return { version: scope.version, highlights };
}

/** The range must lie inside text the learner sees now; the explanation only once shown. */
function checkRange(view: FieldView, field: string, start: number, end: number) {
  const text = fieldText(view, field);
  if (!text.ok) throw new AppError('validation_failed', { field: text.reason });
  if (end <= start) throw new AppError('validation_failed', { end: 'before_start' });
  if (end > text.text.length) throw new AppError('validation_failed', { end: 'too_big' });
}

/**
 * Adds a highlight over text the learner sees now. A request naming an id already made by this
 * learner on this question changes nothing (a retry); an id anyone else used is refused.
 */
export async function addHighlight(
  deps: StudyDeps,
  actor: Actor,
  ref: ItemRef,
  request: NewHighlightRequest,
) {
  const { scope, view } = await highlightView(deps, actor, ref);
  if (!scope) throw notFound();
  checkRange(view, request.field, request.start, request.end);
  const existing = await deps.tools.highlightsOf(scope);
  const id = request.id ?? deps.newId();
  if (existing.some((h) => h.id === id)) return listHighlights(deps, actor, ref);
  if (existing.length >= MAX_HIGHLIGHTS)
    throw new AppError('validation_failed', { highlights: 'too_big' });
  const color = request.color ?? 'yellow';
  await deps.tools.addHighlight({ ...scope, ...request, id, color });
  const after = await listHighlights(deps, actor, ref);
  if (!after.highlights.some((h) => h.id === id)) throw new AppError('version_conflict');
  return after;
}

/** Changes one of the learner's highlights: its colour, or its range within the same field. */
export async function changeHighlight(
  deps: StudyDeps,
  actor: Actor,
  ref: ItemRef,
  id: string,
  change: HighlightChangeRequest,
) {
  const { scope, view } = await highlightView(deps, actor, ref);
  if (!scope || !isId(id)) throw notFound();
  const current = (await deps.tools.highlightsOf(scope)).find((h) => h.id === id);
  if (!current) throw notFound();
  checkRange(view, current.field, change.start ?? current.start, change.end ?? current.end);
  await deps.tools.changeHighlight(scope, id, change);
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
