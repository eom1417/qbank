import type { StudySession } from '../../design-system/components/xr/study/session.js';
import { freshItem } from './rules.js';
import type { SimQuestion } from './blocks.js';

const nothing = () => undefined;

/**
 * A question shown outside any session (library detail): everything revealed, nothing
 * changeable. Adapts the read page onto the workspace's own reading column.
 */
export function readOnlySession(q: SimQuestion): StudySession {
  return {
    rules: { mode: 'tutor', review: true, forwardOnly: false, usesMark: false, startedAt: 0 },
    total: 1,
    position: 0,
    question: q.view,
    state: { ...freshItem(), locked: true },
    reveal: q.reveal,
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
