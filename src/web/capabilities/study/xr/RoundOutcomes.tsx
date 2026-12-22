import { useCallback } from 'react';
import type { RoundKind, RoundSummary } from '../../../../contracts/study-rounds.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { ShieldCheck } from '../../../design-system/components/xr/core/icons.js';
import { PageSection, Row, Rows } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { fetchMonthlyHistory, fetchWeeklyReview } from '../rounds-api.js';
import { useMonthlyCompare } from '../use-monthly-compare.js';

/** The week's shared review: how the members did per question, never who (M45, DEC-53). */
function WeeklyReview({ roundId }: { roundId: string }) {
  const { t } = useI18n();
  const { state } = useQuery(useCallback(() => fetchWeeklyReview(roundId), [roundId]));
  if (state.status !== 'ready') return null;
  const review = state.data;
  if (review.shown !== 'shown')
    return <p className="x-hint">{t(`rounds.weekly.${review.shown}`)}</p>;
  const mineText = (mine: boolean | null) =>
    mine === null ? '' : ` · ${t(mine ? 'rounds.mine.right' : 'rounds.mine.wrong')}`;
  return (
    <>
      <p className="x-hint">{fill(t('rounds.weekly.members'), { n: review.participants })}</p>
      <Rows label={t('rounds.weekly.title')}>
        {review.questions.map((q) => (
          <Row
            key={q.questionId}
            title={<bdi>{q.excerpt}</bdi>}
            meta={`${fill(t('rounds.weekly.counts'), { correct: q.correct, answered: q.answered })}${mineText(q.mineCorrect)}`}
          />
        ))}
      </Rows>
    </>
  );
}

/** This month's scores beside those of members who also agreed, with no names (M51). */
function MonthlyCompare({ roundId }: { roundId: string }) {
  const lines = useMonthlyCompare(roundId);
  return (
    lines && (
      <ul className="x-policy">
        {lines.map((line, index) => (
          <li key={index}>{line}</li>
        ))}
      </ul>
    )
  );
}

/** The member's own monthly assessments, month by month; nobody else's (M46). */
function MonthlyHistory({ roundId }: { roundId: string }) {
  const { t } = useI18n();
  const { state } = useQuery(useCallback(() => fetchMonthlyHistory(roundId), [roundId]));
  if (state.status !== 'ready') return null;
  if (state.data.months.length === 0) return <p className="x-hint">{t('rounds.monthly.none')}</p>;
  const scoreOf = (m: { correct: number | null; total: number }) =>
    m.correct === null
      ? t('rounds.monthly.open')
      : fill(t('rounds.monthly.score'), { correct: m.correct, total: m.total });
  return (
    <Rows label={t('xr.rounds.monthly')}>
      {state.data.months.map((m) => (
        <Row key={m.month} title={<bdi>{m.month}</bdi>} meta={scoreOf(m)} />
      ))}
    </Rows>
  );
}

/**
 * What the round shares back, only as far as DEC-53 allows: the week's counts with no names, or
 * the member's own months and the consented comparison. Off, each result stays private.
 */
export function RoundOutcomes(props: { round: RoundSummary; kind: RoundKind; compare: boolean }) {
  const { t } = useI18n();
  const { round, kind } = props;
  const title =
    kind === 'weekly'
      ? t('rounds.weekly.title')
      : fill(t('rounds.monthly.title'), { minutes: round.monthlyMinutes });
  return (
    <PageSection title={title}>
      {!props.compare && <Callout icon={ShieldCheck}>{t('xr.rounds.compareOff')}</Callout>}
      {kind === 'weekly' ? (
        <WeeklyReview roundId={round.id} />
      ) : (
        <>
          <MonthlyHistory roundId={round.id} />
          <MonthlyCompare roundId={round.id} />
        </>
      )}
    </PageSection>
  );
}
