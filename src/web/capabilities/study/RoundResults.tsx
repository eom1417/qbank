import { useCallback, useState } from 'react';
import type { RoundSummary } from '../../../contracts/study-rounds.js';
import { MutedText, Stack, Subtitle } from '../../design-system/index.js';
import { useQuery } from '../../platform/api/use-query.js';
import { fill } from '../../platform/i18n/fill.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { RoundChoicesFields } from './RoundChoicesFields.js';
import { fetchMonthlyCompare, fetchMonthlyHistory, fetchWeeklyReview } from './rounds-api.js';

/** The week's shared review: how the members did per question, no names (M45). */
function WeeklyResults({ roundId }: { roundId: string }) {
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
function MonthlyResults({ roundId }: { roundId: string }) {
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

/** This month's scores beside those of members who also agreed to compare, no names (M51). */
function MonthlyCompare({ roundId }: { roundId: string }) {
  const { t } = useI18n();
  const { state } = useQuery(useCallback(() => fetchMonthlyCompare(roundId), [roundId]));
  if (state.status !== 'ready' || state.data.shown !== 'shown') return null;
  const { mine, others } = state.data;
  return (
    <Stack>
      <MutedText>{fill(t('rounds.compare.mine'), mine)}</MutedText>
      {others.map((score, index) => (
        <MutedText key={index}>{fill(t('rounds.compare.other'), score)}</MutedText>
      ))}
    </Stack>
  );
}

/**
 * A round's outcomes for the member: their own choices, the week's shared review and the month's
 * results; a changed choice reloads what it may reveal.
 */
export function RoundOutcomes({ round }: { round: RoundSummary }) {
  const { t } = useI18n();
  const [version, setVersion] = useState(0);
  const changed = useCallback(() => setVersion((v) => v + 1), []);
  return (
    <Stack>
      <RoundChoicesFields roundId={round.id} changed={changed} />
      <Subtitle>{t('rounds.weekly.title')}</Subtitle>
      <WeeklyResults key={`w${version}`} roundId={round.id} />
      <Subtitle>{fill(t('rounds.monthly.title'), { minutes: round.monthlyMinutes })}</Subtitle>
      <MonthlyResults roundId={round.id} />
      <MonthlyCompare key={`m${version}`} roundId={round.id} />
    </Stack>
  );
}
