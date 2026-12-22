/**
 * A share-link attempt in the study workspace (S-21, S-27): the attempt flow (`useAttempt`)
 * adapted to the workspace's StudySession. The server keeps every answer, the flag, the clock,
 * the attempt limit and what may be revealed; the workspace only renders and asks.
 */
import { useEffect, useState } from 'react';
import type { TakeItemResponse } from '../../../../contracts/take.js';
import type { StudySession } from '../../../design-system/components/xr/study/session.js';
import { errorMessageKey } from '../../../platform/api/messages.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { useDeadline } from '../../exam-ui/use-deadline.js';
import { questionPictureIds, shapeQuestion } from '../../study/engine/question-view.js';
import { navigationOf } from '../take-flow.js';
import type { useAttempt } from '../use-attempt.js';
import { usePictures } from '../use-pictures.js';
import { takeCells, takeItemState, takePartsOf, takeRules } from './take-view.js';

type Attempt = ReturnType<typeof useAttempt>;

/** Tutor-like practice keeps the choice here until it is checked; it resets on each question. */
function useSelection(item: TakeItemResponse | null) {
  const [selected, setSelected] = useState<string[]>([]);
  const position = item?.position;
  useEffect(() => setSelected([]), [position]);
  return [selected, setSelected] as const;
}

/** The question with its pictures as they arrive with the attempt token. */
function useShaped(attempt: Attempt) {
  const parts = attempt.item ? takePartsOf(attempt.item) : null;
  const url = usePictures(attempt.pictures, parts ? questionPictureIds(parts) : []);
  return parts && attempt.item ? shapeQuestion(`take:${attempt.item.position}`, parts, url) : null;
}

/** One short line for the last problem: a choice not saved, or a refusal in the server's words. */
function useProblem(attempt: Attempt, failText: string) {
  const { t } = useI18n();
  const [submitError, setSubmitError] = useState<MessageKey | null>(null);
  const error = submitError ?? attempt.error;
  const line = attempt.saving === 'failed' ? failText : error ? t(error) : null;
  const finish = () => {
    setSubmitError(null);
    attempt.submit().catch((e: unknown) => setSubmitError(errorMessageKey(e)));
  };
  return { line, finish };
}

export function useTakeSession(attempt: Attempt, failText: string): StudySession | null {
  const [startedAt] = useState(() => Date.now());
  const { state, item } = attempt;
  const deadline = useDeadline(state.secondsLeft, attempt.timeUp, item?.position);
  const [selected, setSelected] = useSelection(item);
  const shaped = useShaped(attempt);
  const problem = useProblem(attempt, failText);
  if (!item || !shaped) return null;
  const rules = takeRules(state, deadline, startedAt);
  const tutor = rules.mode === 'tutor';
  const nav = navigationOf(state.allowed, item.position, item.total);
  const chosen = tutor && !item.feedback ? selected : item.saved;
  return {
    rules,
    total: item.total,
    position: item.position,
    question: shaped.view,
    state: takeItemState(item, chosen),
    reveal: shaped.reveal,
    cells: takeCells(state),
    unsaved: attempt.saving === 'saving' ? 1 : 0,
    saveProblem: problem.line,
    go: (position) => nav.canGo(position) && attempt.go(position),
    choose: (letters) => (tutor ? setSelected(letters) : void attempt.choose(letters)),
    eliminate: () => undefined,
    submit: () => void attempt.choose(selected),
    toggle: (kind) => kind === 'mark' && state.allowed.flag && attempt.toggleFlag(),
    saveNote: async () => undefined,
    setHighlights: () => undefined,
    report: () => undefined,
    finish: problem.finish,
  };
}
