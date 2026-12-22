import type { QuestionResponse } from '../../../../contracts/questions.js';
import type { ItemResponse } from '../../../../contracts/study.js';
import { mediaSrc } from '../../../capabilities/sources/api.js';
import { questionViewOf } from '../../../capabilities/study/engine/question-view.js';
import type { StudySession } from '../../../design-system/components/xr/study/session.js';

const nothing = () => undefined;
const idle = { on: false, status: 'idle' as const };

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
  };
}

/**
 * A question shown outside any session (S-08 library detail): everything revealed, nothing
 * changeable, never an attempt (FR-17-005). Adapts the read page onto the reading column.
 */
export function readOnlySession(q: QuestionResponse, book: BookLine): StudySession {
  const { view, reveal } = questionViewOf('read', itemOf(q, book), mediaSrc);
  return {
    rules: { mode: 'tutor', review: true, forwardOnly: false, usesMark: false, startedAt: 0 },
    total: 1,
    position: 0,
    question: view,
    state: {
      chosen: [],
      eliminated: [],
      submitted: false,
      locked: true,
      flag: idle,
      mark: idle,
      fav: idle,
      note: '',
      highlights: [],
      reported: false,
    },
    reveal,
    cells: [],
    unsaved: 0,
    saveProblem: null,
    go: nothing,
    choose: nothing,
    eliminate: nothing,
    submit: nothing,
    toggle: nothing,
    saveNote: () => Promise.resolve(),
    setHighlights: nothing,
    report: nothing,
    finish: nothing,
  };
}
