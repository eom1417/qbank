import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';
import type { InsightsResponse } from '../../../../contracts/analytics.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { TrendChart, type TrendPoint } from '../../../design-system/components/xr/core/Charts.js';
import {
  EmptyState,
  Stat,
  Stats,
  type Column,
} from '../../../design-system/components/xr/core/Data.js';
import { ChartLine, Play } from '../../../design-system/components/xr/core/icons.js';
import { SelectField } from '../../../design-system/components/xr/core/Inputs.js';
import { Segmented } from '../../../design-system/components/xr/core/Segmented.js';
import { PageHeader, PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useDates } from '../../../platform/i18n/dates.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { usePercent } from '../../../platform/i18n/percent.js';
import { fetchBanks } from '../../library/api.js';
import { fetchHistory, fetchInsights } from '../api.js';
import { DueForecast } from './DueForecast.js';
import { ImportQuality, NextSession, QuestionFault } from './InsightsMore.js';
import { SystemBars } from './SystemBars.js';

type Range = '' | '30' | '7';
type T = (key: MessageKey) => string;
/** Fewer answers than this in the period and trends and weak areas would mislead. */
const MIN_ANSWERS = 20;

const listBanks = () => fetchBanks();
const allSessions = () => fetchHistory('', '');

function Filters(props: {
  range: Range;
  bank: string;
  onRange(r: Range): void;
  onBank(b: string): void;
}) {
  const { t } = useI18n();
  const { state } = useQuery(listBanks);
  const owned = state.status === 'ready' ? state.data.banks : [];
  const banks = [
    { value: '', label: t('xr.insights.allBanks') },
    ...owned.map((b) => ({ value: b.id, label: b.name })),
  ];
  const ranges = [
    { value: '' as const, label: t('xr.insights.allTime') },
    { value: '30' as const, label: t('xr.insights.days30') },
    { value: '7' as const, label: t('xr.insights.days7') },
  ];
  return (
    <div className="x-filter-row">
      <Segmented
        label={t('xr.insights.period')}
        segments={ranges}
        value={props.range}
        onChange={(v) => props.onRange(v)}
      />
      <SelectField
        label={t('xr.insights.bank')}
        value={props.bank}
        options={banks}
        onChange={(v) => props.onBank(v)}
      />
    </div>
  );
}

/** The time of every session in the history, whatever the filters (its label says so). */
function StudyTime() {
  const { t } = useI18n();
  const { state } = useQuery(allSessions);
  const seconds =
    state.status === 'ready' ? state.data.sessions.reduce((n, s) => n + s.seconds, 0) : null;
  const minutes = seconds === null ? null : Math.max(1, Math.round(seconds / 60));
  return (
    <Stat
      label={t('xr.insights.studyTime')}
      value={minutes === null ? '—' : fill(t('xr.insights.minutes'), { n: minutes })}
    />
  );
}

function Totals({ insights }: { insights: InsightsResponse }) {
  const { t } = useI18n();
  const percent = usePercent();
  const rate = insights.accuracy;
  return (
    <Stats label={t('xr.insights.totals')}>
      <Stat
        label={t('xr.insights.answered')}
        value={insights.answered}
        detail={t('xr.insights.answered.detail')}
      />
      <Stat
        label={t('xr.insights.accuracy')}
        value={percent(rate.percent)}
        detail={fill(t('xr.insights.accuracy.detail'), { part: rate.part, whole: rate.whole })}
      />
      <Stat label={t('xr.insights.unique')} value={insights.unique} />
      <StudyTime />
    </Stats>
  );
}

const trendColumns = (t: T, percent: (n: number) => string): Column<TrendPoint>[] => [
  { key: 'w', label: t('xr.insights.weekOf'), render: (p) => p.label },
  {
    key: 'v',
    label: t('xr.insights.accuracy'),
    numeric: true,
    render: (p) => percent(p.value),
  },
  { key: 'n', label: t('xr.insights.answered'), numeric: true, render: (p) => p.n },
];

function Trend({ weeks }: { weeks: InsightsResponse['weeks'] }) {
  const { t } = useI18n();
  const { calendarDay } = useDates();
  const percent = usePercent();
  const points = weeks.map((w) => ({
    label: calendarDay(w.weekStart),
    value: w.accuracy.percent ?? 0,
    n: w.accuracy.whole,
  }));
  if (points.length < 2) return <p className="x-hint">{t('xr.insights.trendNeeds')}</p>;
  const small = weeks.filter((w) => w.smallSample).length;
  const labels = {
    chart: t('xr.insights.chart'),
    table: t('xr.insights.table'),
    view: t('xr.insights.view'),
  };
  const describe = (p: TrendPoint) =>
    fill(t('xr.insights.point'), { week: p.label, rate: Math.round(p.value), n: p.n });
  return (
    <>
      <TrendChart
        label={t('xr.insights.weekly')}
        points={points}
        describe={describe}
        columns={trendColumns(t, percent)}
        labels={labels}
      />
      {small > 0 && <p className="x-hint">{fill(t('xr.gaps6.trend.small'), { n: small })}</p>}
    </>
  );
}

function NotEnough({ answered }: { answered: number }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  return (
    <EmptyState
      icon={ChartLine}
      title={t('xr.insights.notEnough')}
      body={fill(t('xr.insights.notEnough.body'), { min: MIN_ANSWERS, n: answered })}
      action={
        <Button variant="primary" icon={Play} onClick={() => void navigate('/study')}>
          {t('xr.insights.start')}
        </Button>
      }
    />
  );
}

function Analysis({ insights }: { insights: InsightsResponse }) {
  const { t } = useI18n();
  if (insights.answered < MIN_ANSWERS) return <NotEnough answered={insights.answered} />;
  return (
    <>
      <PageSection title={t('xr.insights.weekly')}>
        <Trend weeks={insights.weeks} />
      </PageSection>
      <PageSection title={t('xr.insights.weak')}>
        <SystemBars insights={insights} />
      </PageSection>
    </>
  );
}

function HistoryLink({ bank }: { bank: string }) {
  const { t } = useI18n();
  const { state } = useQuery(useCallback(() => fetchHistory(bank, ''), [bank]));
  if (state.status !== 'ready') return null;
  const n = state.data.sessions.filter((s) => s.status === 'finished').length;
  return (
    <PageSection
      title={t('xr.insights.history')}
      actions={<a href="/study?tab=history">{t('xr.insights.allSessions')}</a>}
    >
      <p className="x-hint">{fill(t('xr.insights.finished'), { n })}</p>
    </PageSection>
  );
}

/**
 * Insights (S-19): totals, weekly accuracy, weakest systems, reviews due, a useful next session
 * and, for one bank, what its imports gave. Own data only.
 */
export function InsightsScreen() {
  const { t } = useI18n();
  const [range, setRange] = useState<Range>('');
  const [bank, setBank] = useState('');
  const { state } = useQuery(useCallback(() => fetchInsights(bank, range), [bank, range]));
  return (
    <>
      <PageHeader title={t('xr.insights.title')} description={t('xr.insights.about')} />
      <Filters range={range} bank={bank} onRange={setRange} onBank={setBank} />
      {state.status === 'ready' && (
        <>
          <Totals insights={state.data} />
          <QuestionFault bank={bank} />
          <Analysis insights={state.data} />
        </>
      )}
      <DueForecast bank={bank} />
      <NextSession bank={bank} />
      {bank && <ImportQuality bank={bank} />}
      <HistoryLink bank={bank} />
    </>
  );
}
