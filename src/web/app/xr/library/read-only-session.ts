import type { QuestionResponse } from '../../../../contracts/questions.js';
import type { ItemResponse } from '../../../../contracts/study.js';
import { mediaSrc } from '../../../capabilities/sources/api.js';
import {
  questionViewOf,
  type QuestionWords,
} from '../../../capabilities/study/engine/question-view.js';
import { readOnlySession as shown } from '../../../design-system/components/xr/study/read-only.js';
import type { StudySession } from '../../../design-system/components/xr/study/session.js';

/** Where the question comes from: its book's name and year, as a study item says it. */
export interface BookLine {
  source: string;
  year: number | null;
}

/** The owner's question as a finished study item: answered nothing, the key and explanation shown. */
function itemOf(q: QuestionResponse, book: BookLine): ItemResponse {
  return {
    position: 0,
    total: 1,
    questionId: q.id,
    stem: q.stem,
    options: q.options,
    multiSelect: q.multiSelect,
    pictureIds: q.pictures.map((p) => p.id),
    optionPictureIds: {},
    case: null,
    flagged: false,
    favorite: false,
    solution: {
      chosen: [],
      correct: false,
      answers: q.answers,
      explanation: q.explanation,
      pictureIds: [],
      studyNote: null,
    },
    reason: null,
    provenance: { ...book, page: q.page, number: q.number },
    saved: [],
    examFlag: false,
    changeable: false,
    eliminated: [],
    topics: [],
    choose: q.multiSelect ? q.answers.length : 1,
    casePositions: [],
  };
}

/**
 * A question shown outside any session (S-08 library detail): everything revealed, nothing
 * changeable, never an attempt (FR-17-005). Adapts the read page onto the reading column.
 */
export function readOnlySession(
  q: QuestionResponse,
  book: BookLine & { topics: string[] },
  words: QuestionWords,
): StudySession {
  const { topics, ...source } = book;
  const { view, reveal } = questionViewOf('read', itemOf(q, source), mediaSrc, words);
  return shown({ ...view, topics }, reveal);
}

/** A revealed item the server sent (a shared question, M43), its pictures from `src`. */
export function readOnlyItem(
  item: ItemResponse,
  src: (mediaId: string) => string,
  words: QuestionWords,
): StudySession {
  const { view, reveal } = questionViewOf('read', item, src, words);
  return shown(view, reveal);
}
