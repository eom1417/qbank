import type { Db } from '../../../platform/db/index.js';

/** One question version as one learner sees it: the key of their highlights. */
export interface HighlightScope {
  ownerId: string;
  questionId: string;
  version: number;
}

export interface NewHighlight extends HighlightScope {
  id: string;
  field: string;
  start: number;
  end: number;
}

type ItemKey = { ownerId: string; sessionId: string; position: number };

const highlightsOf = (db: Db, scope: HighlightScope) =>
  db
    .selectFrom('question_highlight')
    .select(['id', 'field', 'start', 'end'])
    .where('owner_id', '=', scope.ownerId)
    .where('question_id', '=', scope.questionId)
    .where('version', '=', scope.version)
    .orderBy('created_at')
    .orderBy('id')
    .execute();

/** Removes one of the learner's highlights on this question; false when there was none. */
async function removeHighlight(db: Db, scope: HighlightScope, id: string) {
  const result = await db
    .deleteFrom('question_highlight')
    .where('id', '=', id)
    .where('owner_id', '=', scope.ownerId)
    .where('question_id', '=', scope.questionId)
    .where('version', '=', scope.version)
    .executeTakeFirst();
  return result.numDeletedRows > 0n;
}

/**
 * Sets the struck-out options of an item still open (STU-05). An exam answer saved so far loses
 * any letter struck out with it; an answered item is never touched.
 */
async function setEliminated(db: Db, key: ItemKey, letters: string[], chosen: string[] | null) {
  const result = await db
    .updateTable('study_item')
    .set({ eliminated: letters, ...(chosen ? { chosen } : {}) })
    .where('owner_id', '=', key.ownerId)
    .where('session_id', '=', key.sessionId)
    .where('position', '=', key.position)
    .where('answered_at', 'is', null)
    .executeTakeFirst();
  return result.numUpdatedRows > 0n;
}

/** A learner's own study tools on questions: highlights and struck-out options (WP13). */
export function createStudyToolsRepository(db: Db) {
  return {
    highlightsOf: (scope: HighlightScope) => highlightsOf(db, scope),
    addHighlight: async (h: NewHighlight) => {
      await db
        .insertInto('question_highlight')
        .values({
          id: h.id,
          owner_id: h.ownerId,
          question_id: h.questionId,
          version: h.version,
          field: h.field,
          start: h.start,
          end: h.end,
        })
        .execute();
    },
    removeHighlight: (scope: HighlightScope, id: string) => removeHighlight(db, scope, id),
    setEliminated: (key: ItemKey, letters: string[], chosen: string[] | null) =>
      setEliminated(db, key, letters, chosen),
  };
}

export type StudyToolsRepository = ReturnType<typeof createStudyToolsRepository>;
