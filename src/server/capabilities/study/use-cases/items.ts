import type { ItemResponse } from '../../../../contracts/study.js';
import { AppError, notFound } from '../../../platform/errors/index.js';
import type { Actor } from '../../identity/index.js';
import type { ItemRow, SessionRow } from '../adapters/session-repository.js';
import {
  canChange,
  isCorrect,
  picturesBeforeReveal,
  picturesWithExplanation,
  type Snapshot,
} from '../../exam-rules/index.js';
import { audienceOf, solutionShown } from '../domain/session-view.js';
import type { StudyDeps } from './deps.js';
import { noteDifficulty } from './difficulty.js';
import { getSession, ownedSession } from './sessions.js';

async function itemAt(deps: StudyDeps, actor: Actor, sessionId: string, position: number) {
  const session = await ownedSession(deps, actor, sessionId);
  const items = await deps.sessions.itemsOf(actor.accountId, session.id);
  const item = items[position];
  if (!item) throw notFound();
  return { session, item, items };
}

function changeableNow(deps: StudyDeps, session: SessionRow, item: ItemRow) {
  if (item.voided_at !== null) return false;
  if (session.mode === 'tutor') return item.answered_at === null;
  return canChange(session, item, session.position, deps.clock.now());
}

/** A struck-out option cannot be chosen until it is restored (STU-05). */
export function refuseEliminated(item: ItemRow, chosen: readonly string[]) {
  if (chosen.some((letter) => item.eliminated.includes(letter)))
    throw new AppError('validation_failed', { chosen: 'eliminated' });
}

/** The solution once it may be seen: graded on the snapshot, with the AI's note as it is now. */
async function solutionOf(deps: StudyDeps, actor: Actor, item: ItemRow, snapshot: Snapshot) {
  const studyNote = item.question_id
    ? await deps.questions.studyNoteOf(actor.accountId, item.question_id)
    : null;
  return {
    chosen: item.chosen ?? [],
    correct: item.correct === true,
    answers: snapshot.answers,
    explanation: snapshot.explanation,
    pictureIds: picturesWithExplanation(snapshot),
    studyNote,
  };
}

/** Its book and page (M42): an exam names them only once submitted, as they could lead to its key. */
const provenanceShown = (session: SessionRow, snapshot: Snapshot, shown: boolean) =>
  session.mode === 'tutor' || shown ? (snapshot.provenance ?? null) : null;

/** The question as its solver sees it before any reveal: text, options and placed pictures. */
export function questionPartsOf(snapshot: Snapshot, audience: 'owner' | 'shared') {
  const pictures = picturesBeforeReveal(snapshot, audience);
  return {
    stem: snapshot.stem,
    options: snapshot.options,
    multiSelect: snapshot.multiSelect,
    choose: snapshot.multiSelect ? snapshot.answers.length : 1,
    pictureIds: pictures.pictureIds,
    optionPictureIds: pictures.optionPictureIds,
    case: pictures.case && { text: pictures.case.text, pictures: pictures.case.pictureIds },
  };
}

/** What the question is about, by name; none once its question is gone. */
export const topicsOf = async (deps: StudyDeps, library: string, questionId: string | null) =>
  questionId === null ? [] : deps.questions.topicNamesOf(library, questionId);

const caseTextOf = (snapshot: Snapshot) => snapshot.placed?.case?.text ?? null;

/** Where the session asks about this question's case (Z8), in order; none without a case. */
function casePositions(items: readonly ItemRow[], snapshot: Snapshot): number[] {
  const text = caseTextOf(snapshot);
  if (text === null) return [];
  return items.filter((i) => caseTextOf(i.snapshot as Snapshot) === text).map((i) => i.position);
}

/** One question of the session as it was snapshotted, with only what may be seen now. */
async function toItem(
  deps: StudyDeps,
  actor: Actor,
  view: { session: SessionRow; item: ItemRow; items: readonly ItemRow[] },
): Promise<ItemResponse> {
  const { session, item, items } = view;
  const snapshot = item.snapshot as Snapshot;
  const [mark] = item.question_id
    ? await deps.questions.marksOf(actor.accountId, [item.question_id])
    : [];
  const shown = solutionShown(session, item);

  return {
    position: item.position,
    total: items.length,
    questionId: item.question_id,
    ...questionPartsOf(snapshot, audienceOf(session)),
    flagged: mark?.flagged ?? false,
    favorite: mark?.favorite ?? false,
    solution: shown ? await solutionOf(deps, actor, item, snapshot) : null,
    reason: snapshot.reason ?? null,
    provenance: provenanceShown(session, snapshot, shown),
    saved: item.chosen ?? [],
    examFlag: item.flagged,
    changeable: changeableNow(deps, session, item),
    eliminated: item.eliminated,
    voided: item.voided_at !== null,
    topics: await topicsOf(deps, session.library_owner_id ?? actor.accountId, item.question_id),
    casePositions: casePositions(items, snapshot),
  };
}

export { changeableNow, itemAt, provenanceShown, toItem };

export async function getItem(deps: StudyDeps, actor: Actor, sessionId: string, position: number) {
  return toItem(deps, actor, await itemAt(deps, actor, sessionId, position));
}

/**
 * Sends the answer (FR-12-003, FR-12-006): graded against the snapshot, recorded once with its
 * time, then the solution is shown. A second answer to the same item is refused (UAT-045).
 */
export async function answerItem(
  deps: StudyDeps,
  actor: Actor,
  ref: { sessionId: string; position: number },
  answer: { chosen: string[]; seconds: number },
) {
  const { session, item, items } = await itemAt(deps, actor, ref.sessionId, ref.position);
  if (session.mode !== 'tutor') throw new AppError('validation_failed', { mode: 'invalid_value' });
  if (item.voided_at !== null) throw new AppError('question_locked');
  const snapshot = item.snapshot as Snapshot;
  const letters = new Set(snapshot.options.map((o) => o.letter));
  if (!answer.chosen.every((letter) => letters.has(letter)))
    throw new AppError('validation_failed', { chosen: 'invalid_value' });
  refuseEliminated(item, answer.chosen);
  if (!snapshot.multiSelect && answer.chosen.length > 1)
    throw new AppError('validation_failed', { chosen: 'too_big' });
  const now = deps.clock.now();
  const chosen = [...new Set(answer.chosen)].sort();
  const recorded = await deps.sessions.answerItem(
    { ownerId: actor.accountId, sessionId: session.id, position: ref.position },
    { chosen, correct: isCorrect(chosen, snapshot.answers), seconds: answer.seconds, now },
  );
  if (!recorded) throw new AppError('already_answered');
  if (item.question_id) await noteDifficulty(deps, actor.accountId, item.question_id);
  const [saved] = (await deps.sessions.itemsOf(actor.accountId, session.id)).filter(
    (i) => i.position === item.position,
  );
  return toItem(deps, actor, { session, item: saved ?? item, items });
}

/**
 * A new session of only this session's wrong questions (FR-12-011, UAT-046), as they were asked.
 * With none wrong it is refused, so the screen can say so instead of opening an empty session.
 */
export async function retryWrong(deps: StudyDeps, actor: Actor, sessionId: string) {
  const session = await ownedSession(deps, actor, sessionId);
  const wrong = (await deps.sessions.itemsOf(actor.accountId, session.id)).filter(
    (i) => i.correct === false,
  );
  if (wrong.length === 0) throw new AppError('nothing_to_retry');
  const id = deps.newId();
  await deps.sessions.createSession({
    id,
    ownerId: actor.accountId,
    mode: 'tutor',
    kind: 'retry',
    scope: { retryOf: session.id },
    now: deps.clock.now(),
    items: wrong.map((i) => ({ questionId: i.question_id, snapshot: i.snapshot as Snapshot })),
  });
  return getSession(deps, actor, id);
}
