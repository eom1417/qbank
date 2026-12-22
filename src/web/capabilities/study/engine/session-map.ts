/** The navigator's cells from the server's map of a session (NAV-01). */
import { useEffect, useState } from 'react';
import type { ExamStateResponse } from '../../../../contracts/study.js';
import type { SessionMapResponse } from '../../../../contracts/study-tools.js';
import type { MapCell } from '../../../design-system/components/xr/study/model.js';
import { fetchSessionMap } from '../tools-api.js';

/** Tutor: answered, the learner's flag, and right or wrong once sent. */
export const tutorCells = (map: SessionMapResponse | null): MapCell[] =>
  (map?.items ?? []).map((cell) => ({
    position: cell.position,
    answered: cell.answered,
    flagged: cell.flagged,
    marked: false,
    note: false,
    locked: false,
    preview: '',
    result: cell.correct === null ? undefined : cell.correct ? 'correct' : 'incorrect',
  }));

/** Exam: answered and the exam's own mark; never right or wrong before submission. */
export const examCells = (state: ExamStateResponse | null): MapCell[] =>
  (state?.items ?? []).map((cell) => ({
    position: cell.position,
    answered: cell.answered,
    flagged: false,
    marked: cell.flagged,
    note: false,
    locked: !cell.changeable,
    preview: '',
  }));

/** The Tutor map, asked again whenever `version` changes (a move, an answer, a flag). */
export function useTutorMap(sessionId: string, version: string) {
  const [map, setMap] = useState<SessionMapResponse | null>(null);
  useEffect(() => {
    let current = true;
    fetchSessionMap(sessionId).then(
      (next) => current && setMap(next),
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [sessionId, version]);
  return tutorCells(map);
}
