import { useCallback } from 'react';
import { useQuery } from '../../platform/api/use-query.js';
import { fill } from '../../platform/i18n/fill.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { fetchMonthlyCompare } from './rounds-api.js';

/**
 * This month's scores beside those of members who also agreed to compare (M51), as sentences:
 * the member's own first, then the others' with no names. Null while loading and whenever the
 * server shares nothing.
 */
export function useMonthlyCompare(roundId: string): string[] | null {
  const { t } = useI18n();
  const { state } = useQuery(useCallback(() => fetchMonthlyCompare(roundId), [roundId]));
  if (state.status !== 'ready' || state.data.shown !== 'shown') return null;
  const { mine, others } = state.data;
  return [
    fill(t('rounds.compare.mine'), mine),
    ...others.map((score) => fill(t('rounds.compare.other'), score)),
  ];
}
