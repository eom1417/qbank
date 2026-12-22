import type { SummaryItem, SummaryResponse } from '../../../../contracts/study.js';
import type { Actor } from '../../identity/index.js';
import type { Snapshot } from '../../exam-rules/index.js';
import type { ItemRow, SessionRow } from '../adapters/session-repository.js';
import { accuracyByClass, SESSION_GROUP_MINIMUM } from '../domain/class-accuracy.js';
import { solutionShown } from '../domain/session-view.js';
import type { StudyDeps } from './deps.js';
import { provenanceShown } from './items.js';
import { ownedSession } from './sessions.js';

/** An open exam grades nothing yet, so it says nothing of any outcome (FR-13-006). */
function outcomeOf(session: SessionRow, item: ItemRow): SummaryItem['outcome'] {
  if (session.mode === 'exam' && session.status !== 'finished') return null;
  if (item.answered_at === null) return 'unanswered';
  return item.correct === true ? 'correct' : 'incorrect';
}

/** The learner's own flags: an exam's on its items, Tutor's on the questions (as the map shows). */
async function flagsOf(deps: StudyDeps, accountId: string, items: readonly ItemRow[]) {
  const ids = items.flatMap((item) => (item.question_id ? [item.question_id] : []));
  const marks = await deps.questions.marksOf(accountId, ids);
  return new Set(marks.filter((m) => m.flagged).map((m) => m.question_id));
}

/** Every question of the result (S-14), with only what may be seen now. */
async function summaryItems(
  deps: StudyDeps,
  accountId: string,
  session: SessionRow,
  items: readonly ItemRow[],
): Promise<SummaryItem[]> {
  const marked = session.mode === 'tutor' ? await flagsOf(deps, accountId, items) : null;
  return items.map((item) => {
    const snapshot = item.snapshot as Snapshot;
    const shown = solutionShown(session, item);
    const flagged = marked
      ? item.question_id !== null && marked.has(item.question_id)
      : item.flagged;
    return {
      position: item.position,
      outcome: outcomeOf(session, item),
      chosen: item.chosen ?? [],
      answers: shown ? snapshot.answers : null,
      printed: provenanceShown(session, snapshot, shown)?.number ?? null,
      flagged,
      seconds: item.answered_at === null ? null : item.seconds,
      ...(item.voided_at === null ? {} : { voided: true }),
    };
  });
}

/**
 * The session's accuracy by system and main category (S-14), grouped as Insights groups them
 * (S-19). An open exam has graded nothing, so it has no groups (FR-13-006).
 */
async function classesOfSession(
  deps: StudyDeps,
  accountId: string,
  session: SessionRow,
  answered: readonly ItemRow[],
) {
  if (session.mode === 'exam' && session.status !== 'finished')
    return { systems: [], categories: [] };
  const answers = answered.map((item) => ({
    questionId: item.question_id ?? `item:${item.position}`,
    correct: item.correct === true,
  }));
  const questionIds = answered.flatMap((item) => (item.question_id ? [item.question_id] : []));
  const classes = await deps.questions.classesOf(accountId, { questionIds });
  const ofKind = (kind: 'system' | 'category') =>
    accuracyByClass(
      answers,
      classes.filter((c) => c.kind === kind),
      SESSION_GROUP_MINIMUM,
    );
  return { systems: ofKind('system'), categories: ofKind('category') };
}

/** The end of the session (FR-12-010, UI-15): counts with what each is out of, and the wrong ones. */
export async function summary(
  deps: StudyDeps,
  actor: Actor,
  sessionId: string,
): Promise<SummaryResponse> {
  const session = await ownedSession(deps, actor, sessionId);
  const items = await deps.sessions.itemsOf(actor.accountId, session.id);
  const counted = items.filter((i) => i.voided_at === null).length;
  const answered = items.filter((i) => i.answered_at !== null);
  const correct = answered.filter((i) => i.correct === true).length;
  const chapters = new Map<string | null, { answered: number; correct: number }>();
  for (const item of answered) {
    const chapterId = (item.snapshot as Snapshot).chapterId;
    const counts = chapters.get(chapterId) ?? { answered: 0, correct: 0 };
    chapters.set(chapterId, {
      answered: counts.answered + 1,
      correct: counts.correct + (item.correct ? 1 : 0),
    });
  }
  return {
    total: counted,
    answered: answered.length,
    correct,
    wrong: answered.length - correct,
    skipped: counted - answered.length,
    seconds: answered.reduce((sum, i) => sum + (i.seconds ?? 0), 0),
    byChapter: [...chapters].map(([chapterId, counts]) => ({ chapterId, ...counts })),
    wrongItems: answered
      .filter((i) => i.correct === false)
      .map((i) => ({ position: i.position, excerpt: (i.snapshot as Snapshot).stem.slice(0, 160) })),
    items: await summaryItems(deps, actor.accountId, session, items),
    ...(await classesOfSession(deps, actor.accountId, session, answered)),
    groupMinimum: SESSION_GROUP_MINIMUM,
  };
}
