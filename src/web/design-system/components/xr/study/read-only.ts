import type { ItemState, QuestionView, Reveal } from './model.js';
import type { StudySession } from './session.js';

const nothing = () => undefined;
const idle = { on: false, status: 'idle' } as const;

/** A question as it is answered nothing: no choice, no marks, no note, locked. */
const UNTOUCHED: ItemState = {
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
};

/**
 * One question shown outside any session (library detail, the landing's sample): everything
 * revealed, nothing changeable, never an attempt (FR-17-005).
 */
export function readOnlySession(question: QuestionView, reveal: Reveal | null): StudySession {
  return {
    rules: { mode: 'tutor', review: true, forwardOnly: false, usesMark: false, startedAt: 0 },
    total: 1,
    position: 0,
    question,
    state: UNTOUCHED,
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
