type Mark = { flagged?: boolean | undefined; favorite?: boolean | undefined };
import { notFound } from '../../../platform/errors/index.js';
import type { Actor } from '../../identity/index.js';
import type { StudyDeps } from './deps.js';
import { itemAt } from './items.js';

type ItemRef = { sessionId: string; position: number };
type ReportKind = 'ambiguous' | 'image_missing' | 'wrong_key' | 'other';

/** The item's question, reached through a session the actor may still open (owner or learner). */
export async function questionOf(deps: StudyDeps, actor: Actor, ref: ItemRef) {
  const { session, item } = await itemAt(deps, actor, ref.sessionId, ref.position);
  if (!item.question_id) throw notFound();
  return { session, questionId: item.question_id };
}

/**
 * The actor's own flag and favourite on the item's question (FR-12-007, DF-10): an invited
 * learner marks the owner's question in their own row; nobody sees another account's marks.
 */
export async function markItem(deps: StudyDeps, actor: Actor, ref: ItemRef, mark: Mark) {
  const { questionId } = await questionOf(deps, actor, ref);
  await deps.questions.setMark(actor.accountId, questionId, mark, deps.clock.now());
  const [saved] = await deps.questions.marksOf(actor.accountId, [questionId]);
  return { flagged: saved?.flagged ?? false, favorite: saved?.favorite ?? false };
}

/**
 * A report raised while studying (FR-09-010): it reaches the review of the question's owner
 * (the library owner for an invited learner), without naming who sent it.
 */
export async function reportItem(
  deps: StudyDeps,
  actor: Actor,
  ref: ItemRef,
  report: { kind: ReportKind; comment: string | null },
) {
  const { session, questionId } = await questionOf(deps, actor, ref);
  const ownerId = session.library_owner_id ?? actor.accountId;
  await deps.questions.addReport({
    id: deps.newId(),
    ownerId,
    questionId,
    ...report,
    now: deps.clock.now(),
  });
}
