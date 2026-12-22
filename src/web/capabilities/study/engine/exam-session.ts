/**
 * An Exam session in the study workspace (S-12) over the existing exam flow (`useExam`). The
 * server keeps answers, the clock and the session mark, and sends no solution, explanation or
 * provenance before submission; the workspace shows only what arrives.
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import type { ExamStateResponse } from '../../../../contracts/study.js';
import type { Rules } from '../../../design-system/components/xr/study/model.js';
import type { StudySession } from '../../../design-system/components/xr/study/session.js';
import { submitExam } from '../api.js';
import { useExam } from '../use-exam.js';
import { idle } from './item-state.js';
import { examCells } from './session-map.js';
import { saveProblemOf, toolState, useItemTools } from './tutor-session.js';

/** When the time runs out, by this browser's clock; the server's own clock decides. */
function useDeadline(state: ExamStateResponse | null, refresh: () => Promise<unknown>) {
  const [deadline, setDeadline] = useState<number | undefined>(undefined);
  const left = state?.secondsLeft ?? null;
  useEffect(() => {
    if (left === null) return setDeadline(undefined);
    const at = Date.now() + left * 1000;
    setDeadline(at);
    const timer = window.setTimeout(() => void refresh().catch(() => undefined), left * 1000 + 500);
    return () => window.clearTimeout(timer);
  }, [left, state?.position, refresh]);
  return deadline;
}

const examRules = (
  state: ExamStateResponse,
  deadline: number | undefined,
  startedAt: number,
): Rules => ({
  mode: 'exam',
  review: state.status === 'finished',
  forwardOnly: state.timing === 'per_question',
  usesMark: true,
  deadline,
  startedAt,
});

export function useExamSession(sessionId: string, failText: string): StudySession | null {
  const exam = useExam(sessionId, null);
  const navigate = useNavigate();
  const [startedAt] = useState(() => Date.now());
  const tools = useItemTools(sessionId, exam.item, exam.setItem);
  const deadline = useDeadline(exam.state, exam.refresh);
  const { item, state } = exam;
  if (!item || !state || !tools.shaped) return null;
  const rules = examRules(state, deadline, startedAt);
  const submit = async () => {
    await submitExam(sessionId);
    void navigate(`/study/sessions/${sessionId}/summary`);
  };
  const unsaved = tools.marks.unsaved + (exam.saving === 'saving' ? 1 : 0);
  return {
    rules,
    total: item.total,
    position: item.position,
    question: tools.shaped.view,
    state: toolState(tools, item, item.saved, !item.changeable, idle(item.examFlag)),
    reveal: null,
    cells: examCells(state),
    unsaved,
    saveProblem: exam.saving === 'failed' ? failText : saveProblemOf(tools, failText),
    go: (position) => void exam.go(position),
    choose: (letters) => void exam.choose(letters),
    eliminate: (letters) => void exam.eliminate(letters),
    submit: () => undefined,
    toggle: (kind) => void (kind === 'mark' ? exam.toggleFlag() : tools.marks.toggle(kind)),
    saveNote: tools.note.save,
    setHighlights: tools.highlights.set,
    report: tools.report,
    finish: () => void submit(),
  };
}
