import type { NotesResponse } from '../../../../contracts/review.js';
import { notFound } from '../../../platform/errors/index.js';
import { isId } from '../../../platform/ids.js';
import type { Actor } from '../../identity/index.js';
import type { StudyDeps } from './deps.js';
import { questionOf } from './item-marks.js';

type ItemRef = { sessionId: string; position: number };
type Note = { body: string; labels: string[] };

/**
 * The account's own private notes on the item's question (FR-09-009; BE-1, owner 2026-12-21):
 * reached through a session it may still open, so an invited learner writes notes on the
 * questions their live invitation lets them study, and a withdrawn one gets the neutral 404.
 * Notes are the writer's alone: the library owner never sees a learner's, nor they the owner's.
 */
export async function listItemNotes(
  deps: StudyDeps,
  actor: Actor,
  ref: ItemRef,
): Promise<NotesResponse> {
  const { questionId } = await questionOf(deps, actor, ref);
  return { notes: await deps.questions.ownNotes.list(actor.accountId, questionId) };
}

export async function addItemNote(deps: StudyDeps, actor: Actor, ref: ItemRef, note: Note) {
  const { questionId } = await questionOf(deps, actor, ref);
  await deps.questions.ownNotes.add({
    id: deps.newId(),
    ownerId: actor.accountId,
    questionId,
    body: note.body,
    labels: [...new Set(note.labels)],
    now: deps.clock.now(),
  });
  return listItemNotes(deps, actor, ref);
}

/** One of the account's own notes on this item's question, or the neutral 404. */
async function ownNoteOn(deps: StudyDeps, actor: Actor, ref: ItemRef, noteId: string) {
  const { notes } = await listItemNotes(deps, actor, ref);
  if (!isId(noteId) || !notes.some((n) => n.id === noteId)) throw notFound();
  return { ownerId: actor.accountId, noteId };
}

export async function changeItemNote(
  deps: StudyDeps,
  actor: Actor,
  target: ItemRef & { noteId: string },
  note: Note,
) {
  const key = await ownNoteOn(deps, actor, target, target.noteId);
  await deps.questions.ownNotes.change(key, { body: note.body, labels: [...new Set(note.labels)] });
  return listItemNotes(deps, actor, target);
}

export async function removeItemNote(
  deps: StudyDeps,
  actor: Actor,
  target: ItemRef & { noteId: string },
) {
  const key = await ownNoteOn(deps, actor, target, target.noteId);
  await deps.questions.ownNotes.remove(key.ownerId, key.noteId);
}
