import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import type { ExamStateResponse, ItemResponse } from '../../../contracts/study.js';
import { ApiError } from '../../platform/api/client.js';
import { errorMessageKey } from '../../platform/api/messages.js';
import type { MessageKey } from '../../platform/i18n/i18n.js';
import type { SaveStatus } from '../exam-ui/save-status.js';
import { useOpenAhead } from '../exam-ui/use-open-ahead.js';
import { fetchExamState, flagExamItem, openExamItem, saveChoice } from './api.js';
import { saveEliminated } from './tools-api.js';
import { useStudyAhead } from './use-study-ahead.js';

/** The exam's map and clock as the server last said; a finished exam goes to its result. */
function useExamState(sessionId: string) {
  const navigate = useNavigate();
  const [state, setState] = useState<ExamStateResponse | null>(null);
  const toResult = useCallback(
    () => void navigate(`/study/sessions/${sessionId}/summary`),
    [navigate, sessionId],
  );
  const refresh = useCallback(async () => {
    const next = await fetchExamState(sessionId);
    setState(next);
    if (next.status === 'finished') toResult();
    return next;
  }, [sessionId, toResult]);
  return { state, refresh, toResult };
}

/**
 * An exam in the browser (UI-17): the server keeps the answers, the flags and the clock; the
 * screen says honestly whether the last choice was saved (FR-13-007, FR-23-006).
 */
export function useExam(sessionId: string, startAt: number | null) {
  const { state, refresh, toResult } = useExamState(sessionId);
  const [item, setItem] = useState<ItemResponse | null>(null);
  const [saving, setSaving] = useState<SaveStatus>('idle');
  const [error, setError] = useState<MessageKey | null>(null);
  const ahead = useStudyAhead(sessionId, item);
  const open = useCallback((position: number) => openExamItem(sessionId, position), [sessionId]);
  const go = useOpenAhead({ open, ahead, show: setItem, setSaving, refresh });
  useEffect(() => {
    refresh()
      .then(async (first) => {
        if (first.status === 'active') await go(startAt ?? first.position);
      })
      .catch((e: unknown) => setError(errorMessageKey(e)));
  }, [refresh, go, startAt]);
  const choose = async (chosen: string[]) => {
    if (!item) return;
    setItem({ ...item, saved: chosen });
    setSaving('saving');
    try {
      setItem(await saveChoice(sessionId, item.position, chosen));
      setSaving('saved');
      await refresh();
    } catch (error) {
      setSaving('failed');
      if (error instanceof ApiError && error.code === 'exam_ended') toResult();
    }
  };
  const toggleFlag = async () => {
    if (item) setItem(await flagExamItem(sessionId, item.position, !item.examFlag));
    await refresh();
  };
  /** Strikes out options (STU-05); the server clears a saved answer struck out with them. */
  const eliminate = async (letters: string[]) => {
    if (!item) return;
    setItem({ ...item, eliminated: letters });
    setItem(await saveEliminated(sessionId, item.position, letters));
    await refresh();
  };
  return { state, item, setItem, saving, error, go, choose, toggleFlag, refresh, eliminate };
}
