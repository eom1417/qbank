import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import type { ItemResponse, SessionResponse } from '../../../contracts/study.js';
import { errorMessageKey } from '../../platform/api/messages.js';
import type { MessageKey } from '../../platform/i18n/i18n.js';
import { fetchItem, fetchSession, savePosition, sendAnswer } from './api.js';
import { saveEliminated } from './tools-api.js';
import { useStudyAhead } from './use-study-ahead.js';

/** Strikes out options (STU-05); a struck-out choice is no longer chosen. */
function striker(
  sessionId: string,
  item: ItemResponse | null,
  setItem: (item: ItemResponse) => void,
  setSelected: Dispatch<SetStateAction<string[]>>,
) {
  return async (letters: string[]) => {
    if (!item) return;
    setItem({ ...item, eliminated: letters });
    setSelected((chosen) => chosen.filter((letter) => !letters.includes(letter)));
    setItem(await saveEliminated(sessionId, item.position, letters));
  };
}

/** Where the session opens: the question asked for when the session has it, else its place. */
export const openingPosition = (startAt: number | null, session: SessionResponse) =>
  startAt !== null && startAt >= 0 && startAt < session.total ? startAt : session.position;

/**
 * A Tutor session in the browser: the current question, the chosen letters, and the time
 * spent on it. The place is saved on the server, so another device carries on (FR-12-008).
 * `startAt` opens another question first (a result row opens its own question, S-14).
 */
export function useTutor(sessionId: string, startAt: number | null = null) {
  const [session, setSession] = useState<SessionResponse | null>(null);
  const [item, setItem] = useState<ItemResponse | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState<MessageKey | null>(null);
  const shownAt = useRef(Date.now());
  const wanted = useRef<number | null>(null);
  const ahead = useStudyAhead(sessionId, item);
  const present = useCallback((next: ItemResponse) => {
    setItem(next);
    setSelected(next.solution?.chosen ?? []);
    shownAt.current = Date.now();
  }, []);
  // A question fetched ahead shows at once; the server's answer then confirms it (M34 U3).
  const show = useCallback(
    async (position: number) => {
      wanted.current = position;
      const early = ahead.ready(position);
      if (early) present(early);
      const next = await fetchItem(sessionId, position);
      if (wanted.current !== position) return;
      if (early) setItem(next);
      else present(next);
    },
    [sessionId, ahead, present],
  );
  useEffect(() => {
    fetchSession(sessionId)
      .then(async (loaded) => {
        setSession(loaded);
        await show(openingPosition(startAt, loaded));
      })
      .catch((e: unknown) => setError(errorMessageKey(e)));
  }, [sessionId, show, startAt]);
  const go = async (position: number) => {
    const [saved] = await Promise.all([savePosition(sessionId, position), show(position)]);
    setSession(saved);
  };
  const submit = async () => {
    if (!item) return;
    const seconds = Math.round((Date.now() - shownAt.current) / 1000);
    setItem(await sendAnswer(sessionId, item.position, selected, seconds));
  };
  const eliminate = striker(sessionId, item, setItem, setSelected);
  return { session, item, setItem, selected, setSelected, error, go, submit, eliminate };
}
