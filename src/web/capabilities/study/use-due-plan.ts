import { useCallback } from 'react';
import { useNavigate } from 'react-router';
import { useQuery } from '../../platform/api/use-query.js';
import { useAction } from '../../platform/forms/use-submit.js';
import { fetchDue, startStudy } from './api.js';

/** A session holds at most this many questions. */
const MOST = 200;

/**
 * Today's due questions in these banks with why each is due, or what to study instead
 * (FR-15-005, UAT-063), and starting a review of them in Tutor. Only ever a suggestion.
 */
export function useDuePlan(bankIds: readonly string[]) {
  const navigate = useNavigate();
  const { state } = useQuery(useCallback(() => fetchDue(bankIds), [bankIds]));
  const start = useAction(async (count: number) => {
    const session = await startStudy({ bankIds: [...bankIds] }, 'due', Math.min(count, MOST));
    void navigate(`/study/sessions/${session.id}`);
  });
  return { state, start };
}
