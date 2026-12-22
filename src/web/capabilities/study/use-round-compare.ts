import { useCallback } from 'react';
import type {
  MonthlyCompareResponse,
  WeeklyExamCompareResponse,
} from '../../../contracts/study-rounds.js';
import { useQuery } from '../../platform/api/use-query.js';
import { fill } from '../../platform/i18n/fill.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { fetchMonthlyCompare, fetchWeeklyExamCompare } from './rounds-api.js';

/** The timed round kinds whose scores members may compare: the month's and the week's exam. */
export type ComparedKind = 'monthly' | 'weekly_exam';

type Compared = MonthlyCompareResponse | WeeklyExamCompareResponse;

const MINE_KEY = {
  monthly: 'rounds.compare.mine',
  weekly_exam: 'xrg1.rounds.compare.week',
} as const;

/**
 * This period's scores beside those of members who also agreed to compare (M51; DEC-67 for the
 * weekly exam), as sentences: the member's own first, then the others' with no names. Null
 * while loading and whenever the server shares nothing.
 */
export function useRoundCompare(roundId: string, kind: ComparedKind = 'monthly'): string[] | null {
  const { t } = useI18n();
  const load = useCallback(
    (): Promise<Compared> =>
      kind === 'monthly' ? fetchMonthlyCompare(roundId) : fetchWeeklyExamCompare(roundId),
    [roundId, kind],
  );
  const { state } = useQuery(load);
  if (state.status !== 'ready' || state.data.shown !== 'shown') return null;
  const { mine, others } = state.data;
  return [
    fill(t(MINE_KEY[kind]), mine),
    ...others.map((score) => fill(t('rounds.compare.other'), score)),
  ];
}
