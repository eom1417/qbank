import { useCallback } from 'react';
import { MutedText, Stack } from '../../design-system/index.js';
import { useQuery } from '../../platform/api/use-query.js';
import { fill } from '../../platform/i18n/fill.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { fetchMonthlyHistory, fetchWeeklyReview } from './rounds-api.js';

/** The week's shared review: how the members did per question, no names (M45). */
export function WeeklyResults({ roundId }: { roundId: string }) {
  const { t } = useI18n();
  const { state } = useQuery(useCallback(() => fetchWeeklyReview(roundId), [roundId]));
  if (state.status !== 'ready') return null;
  const review = state.data;
  if (review.shown !== 'shown') return <MutedText>{t(`rounds.weekly.${review.shown}`)}</MutedText>;
  return (
    <Stack>
      <MutedText>{fill(t('rounds.weekly.members'), { n: review.participants })}</MutedText>
      {review.questions.map((q) => (
        <Stack key={q.questionId}>
          <p dir="auto">{q.excerpt}</p>
          <MutedText>
            {fill(t('rounds.weekly.counts'), { correct: q.correct, answered: q.answered })}
            {q.mineCorrect !== null &&
              ` · ${t(q.mineCorrect ? 'rounds.mine.right' : 'rounds.mine.wrong')}`}
          </MutedText>
        </Stack>
      ))}
    </Stack>
  );
}

/** The member's own monthly assessments, month by month; nobody else's (M46). */
export function MonthlyResults({ roundId }: { roundId: string }) {
  const { t } = useI18n();
  const { state } = useQuery(useCallback(() => fetchMonthlyHistory(roundId), [roundId]));
  if (state.status !== 'ready') return null;
  if (state.data.months.length === 0) return <MutedText>{t('rounds.monthly.none')}</MutedText>;
  return (
    <Stack>
      {state.data.months.map((m) => (
        <MutedText key={m.month}>
          <bdi>{m.month}</bdi>
          {' · '}
          {m.correct === null
            ? t('rounds.monthly.open')
            : fill(t('rounds.monthly.score'), { correct: m.correct, total: m.total })}
        </MutedText>
      ))}
    </Stack>
  );
}
