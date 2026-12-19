import type { SessionMapResponse } from '../../../../contracts/study-tools.js';
import { AppError } from '../../../platform/errors/index.js';
import type { Actor } from '../../identity/index.js';
import type { StudyDeps } from './deps.js';
import { itemAt } from './items.js';

/**
 * A Tutor session's map (NAV-01): reached through the session, so a withdrawn learner or another
 * account gets the neutral 404. Flags are the learner's own; a right or wrong mark shows only on
 * an answered item, as the Tutor already reveals it. Exams keep their own map (no correctness).
 */
export async function sessionMap(
  deps: StudyDeps,
  actor: Actor,
  sessionId: string,
): Promise<SessionMapResponse> {
  const { session } = await itemAt(deps, actor, sessionId, 0);
  if (session.mode !== 'tutor') throw new AppError('validation_failed', { mode: 'invalid_value' });
  const items = await deps.sessions.itemsOf(actor.accountId, session.id);
  const ids = items.flatMap((item) => (item.question_id ? [item.question_id] : []));
  const marks = await deps.questions.marksOf(actor.accountId, ids);
  const flagged = new Set(marks.filter((m) => m.flagged).map((m) => m.question_id));
  return {
    position: session.position,
    items: items.map((item) => ({
      position: item.position,
      answered: item.answered_at !== null,
      flagged: item.question_id !== null && flagged.has(item.question_id),
      correct: item.answered_at === null ? null : item.correct,
    })),
  };
}
