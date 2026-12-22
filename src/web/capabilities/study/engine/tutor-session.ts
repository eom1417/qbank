/**
 * A Tutor session in the study workspace (S-12): the existing Tutor flow (`useTutor`) adapted to
 * the workspace's StudySession. The server decides correctness and keeps every answer, mark,
 * highlight and the place in the session.
 */
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import type { ItemResponse, SessionResponse } from '../../../../contracts/study.js';
import type { Rules } from '../../../design-system/components/xr/study/model.js';
import type { StudySession } from '../../../design-system/components/xr/study/session.js';
import type { MessageKey } from '../../../platform/i18n/i18n.js';
import { finishStudy, pictureUrlOf, reportQuestion } from '../api.js';
import { useTutor } from '../use-tutor.js';
import { useSessionAssist } from './assist.js';
import { useItemHighlightSync } from './item-highlights.js';
import { usePrintedNumber } from '../../../platform/i18n/printed-number.js';
import { idle, itemStateOf } from './item-state.js';
import { useMarks } from './marks.js';
import { useQuestionNote } from './notes.js';
import { questionViewOf } from './question-view.js';
import { useTutorMap } from './session-map.js';

/** The shown item's parts that do not depend on the Tutor flow itself. */
export function useItemTools(
  sessionId: string,
  item: ItemResponse | null,
  onSaved: (i: ItemResponse) => void,
) {
  const printed = usePrintedNumber();
  const shaped = useMemo(
    () => (item ? questionViewOf(sessionId, item, pictureUrlOf(sessionId), printed) : null),
    [sessionId, item, printed],
  );
  const position = item?.position ?? -1;
  const highlights = useItemHighlightSync(
    sessionId,
    position,
    shaped?.layouts ?? {},
    !!item?.solution,
  );
  const marks = useMarks(sessionId, item, onSaved);
  const note = useQuestionNote(sessionId, position, item?.questionId ?? null);
  const assist = useSessionAssist(sessionId, position);
  const [reported, setReported] = useState<Record<number, boolean>>({});
  const report = (kind: string, detail: string) => {
    if (position < 0) return;
    void reportQuestion(sessionId, position, kind, detail).then(() =>
      setReported((r) => ({ ...r, [position]: true })),
    );
  };
  return { shaped, highlights, marks, note, assist, reported: !!reported[position], report };
}

export type ItemTools = ReturnType<typeof useItemTools>;

/** The item's state from the tools: Tutor and Exam differ only in the answer and the mark. */
export function toolState(
  tools: ItemTools,
  item: ItemResponse,
  chosen: string[],
  locked: boolean,
  mark = idle(false),
) {
  return itemStateOf({
    item,
    chosen,
    mark,
    flag: tools.marks.flag,
    fav: tools.marks.fav,
    note: tools.note.note,
    highlights: tools.highlights.highlights,
    reported: tools.reported,
    locked,
  });
}

/** One short line when a mark or a highlight could not be saved. */
export const saveProblemOf = (tools: ItemTools, failText: string) =>
  tools.marks.problem || tools.highlights.failed ? failText : null;

const tutorRules = (session: SessionResponse): Rules => ({
  mode: 'tutor',
  review: session.status === 'finished',
  forwardOnly: false,
  usesMark: false,
  startedAt: Date.parse(session.createdAt),
});

/** The server does not show this session (gone, another's, or no longer shared), and why. */
export interface Refused {
  refused: MessageKey;
}

export const refusedBy = (error: MessageKey | null): Refused | null => error && { refused: error };

export function useTutorSession(
  sessionId: string,
  failText: string,
  startAt: number | null = null,
): StudySession | Refused | null {
  const tutor = useTutor(sessionId, startAt);
  const navigate = useNavigate();
  const tools = useItemTools(sessionId, tutor.item, tutor.setItem);
  const item = tutor.item;
  const cells = useTutorMap(sessionId, `${item?.position}:${!!item?.solution}:${item?.flagged}`);
  if (!item || !tutor.session || !tools.shaped) return refusedBy(tutor.error);
  const rules = tutorRules(tutor.session);
  const finish = async () => {
    await finishStudy(sessionId);
    void navigate(`/study/sessions/${sessionId}/summary`);
  };
  return {
    rules,
    total: item.total,
    position: item.position,
    question: tools.shaped.view,
    state: toolState(tools, item, item.solution?.chosen ?? tutor.selected, rules.review),
    reveal: tools.assist.withAi(tools.shaped.reveal),
    cells,
    unsaved: tools.marks.unsaved,
    saveProblem: saveProblemOf(tools, failText),
    go: (position) => void tutor.go(position),
    choose: tutor.setSelected,
    eliminate: (letters) => void tutor.eliminate(letters),
    submit: () => void tutor.submit(),
    toggle: (kind) => void (kind !== 'mark' && tools.marks.toggle(kind)),
    saveNote: tools.note.save,
    setHighlights: tools.highlights.set,
    report: tools.report,
    finish: () => void finish(),
    assist: tools.assist.assist,
  };
}
