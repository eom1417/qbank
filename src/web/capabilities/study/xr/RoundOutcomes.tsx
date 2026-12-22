import { useCallback } from 'react';
import type { RoundKind, RoundSummary } from '../../../../contracts/study-rounds.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { ShieldCheck } from '../../../design-system/components/xr/core/icons.js';
import { PageSection, Row, Rows } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { fetchMonthlyHistory, fetchWeeklyExamHistory, fetchWeeklyReview } from '../rounds-api.js';
import { useRoundCompare, type ComparedKind } from '../use-round-compare.js';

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

/** This period's scores beside those of members who also agreed, with no names (M51). */
function ScoresCompared({ roundId, kind }: { roundId: string; kind: ComparedKind }) {
  const lines = useRoundCompare(roundId, kind);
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

type OwnRow = { period: string; correct: number | null; total: number };

/** The member's own timed sessions of one kind, period by period (M46; DEC-67 weekly exam). */
function useOwnRows(roundId: string, kind: ComparedKind): OwnRow[] | null {
  const load = useCallback(
    async (): Promise<OwnRow[]> =>
      kind === 'monthly'
        ? (await fetchMonthlyHistory(roundId)).months.map((m) => ({ period: m.month, ...m }))
        : (await fetchWeeklyExamHistory(roundId)).weeks.map((w) => ({ period: w.week, ...w })),
    [roundId, kind],
  );
  const { state } = useQuery(load);
  return state.status === 'ready' ? state.data : null;
}

const NONE = { monthly: 'rounds.monthly.none', weekly_exam: 'xrg1.rounds.exam.none' } as const;

/** The member's own results, period by period; nobody else's. */
function OwnHistory({ roundId, kind }: { roundId: string; kind: ComparedKind }) {
  const { t } = useI18n();
  const rows = useOwnRows(roundId, kind);
  if (!rows) return null;
  if (rows.length === 0) return <p className="x-hint">{t(NONE[kind])}</p>;
  const scoreOf = (m: { correct: number | null; total: number }) =>
    m.correct === null
      ? t('rounds.monthly.open')
      : fill(t('rounds.monthly.score'), { correct: m.correct, total: m.total });
  const label = t(kind === 'monthly' ? 'xr.rounds.monthly' : 'xrg1.rounds.weeklyExam');
  return (
    <Rows label={label}>
      {rows.map((m) => (
        <Row key={m.period} title={<bdi>{m.period}</bdi>} meta={scoreOf(m)} />
      ))}
    </Rows>
  );
}

function titleOf(round: RoundSummary, kind: RoundKind, t: ReturnType<typeof useI18n>['t']) {
  if (kind === 'weekly') return t('rounds.weekly.title');
  if (kind === 'weekly_exam') return t('xrg1.rounds.exam.title');
  return fill(t('rounds.monthly.title'), { minutes: round.monthlyMinutes });
}

/**
 * What the round shares back, only as far as DEC-53 and DEC-67 allow: the week's counts with no
 * names, or the member's own exams and the consented comparison. Off, each result stays private.
 */
export function RoundOutcomes(props: { round: RoundSummary; kind: RoundKind; compare: boolean }) {
  const { t } = useI18n();
  const { round, kind } = props;
  return (
    <PageSection title={titleOf(round, kind, t)}>
      {!props.compare && <Callout icon={ShieldCheck}>{t('xr.rounds.compareOff')}</Callout>}
      {kind === 'weekly' ? (
        <WeeklyReview roundId={round.id} />
      ) : (
        <>
          <OwnHistory roundId={round.id} kind={kind} />
          <ScoresCompared roundId={round.id} kind={kind} />
        </>
      )}
    </PageSection>
  );
}
