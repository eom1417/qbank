import type { NotesResponse } from '../../../../contracts/review.js';
import type { ItemResponse } from '../../../../contracts/study.js';
import { notFound } from '../../../platform/errors/index.js';
import { isId } from '../../../platform/ids.js';
import { mayServePicture, picturesWithExplanation } from '../../exam-rules/index.js';
import type { Actor } from '../../identity/index.js';
import type { StudyDeps } from './deps.js';
import { questionPartsOf, topicsOf } from './items.js';
import { studyScopeOf } from './library-scope.js';
import { snapshotOf } from './sessions.js';

/** Which shared question is asked for: the invited bank, and one question of it. */
export interface SharedRef {
  bankId: string;
  questionId: string;
}

/**
 * One ready question of a library shared with the learner (M43, DEC-51), only inside its
 * invitation (banks and edition years, `studyScopeOf`). The owner reads their own elsewhere;
 * a stranger, a revoked or expired invitation, a held question or another year: not-found.
 */
async function sharedQuestionOf(deps: StudyDeps, actor: Actor, ref: SharedRef) {
  if (!isId(ref.bankId) || !isId(ref.questionId)) throw notFound();
  const { library, scope } = await studyScopeOf(deps, actor, { bankIds: [ref.bankId] });
  if (library === actor.accountId || scope === null) throw notFound();
  const [question] = await deps.questions.studyPool(library, {
    ...scope,
    questionIds: [ref.questionId],
  });
  if (!question) throw notFound();
  return { library, snapshot: snapshotOf(question), question };
}

/**
 * The shared question read-only, as a revealed study item (FR-17-005: never an attempt): what
 * a tutor session shows an invitee once answered, the book's key and explanation with its
 * placed pictures, and the learner's own marks. Never unplaced pictures (as through a share),
 * the owner's notes, marks, review reasons, AI note or source files.
 */
export async function sharedQuestion(
  deps: StudyDeps,
  actor: Actor,
  ref: SharedRef,
): Promise<ItemResponse> {
  const { library, snapshot, question } = await sharedQuestionOf(deps, actor, ref);
  const [mark] = await deps.questions.marksOf(actor.accountId, [question.id]);
  return {
    position: 0,
    total: 1,
    questionId: question.id,
    ...questionPartsOf(snapshot, 'shared'),
    flagged: mark?.flagged ?? false,
    favorite: mark?.favorite ?? false,
    solution: {
      chosen: [],
      correct: false,
      answers: snapshot.answers,
      explanation: snapshot.explanation,
      pictureIds: picturesWithExplanation(snapshot),
      studyNote: null,
    },
    reason: null,
    provenance: question.provenance,
    saved: [],
    examFlag: false,
    changeable: false,
    eliminated: [],
    topics: await topicsOf(deps, library, question.id),
    casePositions: [],
  };
}

/** A picture of that question, only one the read-only view shows (placed ones, M34). */
export async function sharedQuestionPicture(
  deps: StudyDeps,
  actor: Actor,
  ref: SharedRef,
  mediaId: string,
) {
  const { library, snapshot } = await sharedQuestionOf(deps, actor, ref);
  if (!isId(mediaId) || !mayServePicture(snapshot, mediaId, 'shared', true)) throw notFound();
  const media = await deps.questions.findMedia(library, mediaId);
  if (!media) throw notFound();
  return deps.pathOf(media.blob_key);
}

/** The learner's own private notes on that question (BE-1), read-only here; never the owner's. */
export async function sharedQuestionNotes(
  deps: StudyDeps,
  actor: Actor,
  ref: SharedRef,
): Promise<NotesResponse> {
  const { question } = await sharedQuestionOf(deps, actor, ref);
  return { notes: await deps.questions.ownNotes.list(actor.accountId, question.id) };
}
