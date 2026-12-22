import type { InsightsResponse } from '../../../../contracts/analytics.js';
import { TrendChart, type TrendPoint } from '../../../design-system/components/xr/core/Charts.js';
import type { Column } from '../../../design-system/components/xr/core/Data.js';
import { useDates } from '../../../platform/i18n/dates.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { usePercent } from '../../../platform/i18n/percent.js';

type T = (key: MessageKey) => string;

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

/** Accuracy per week as a chart or its table; two weeks at least. */
export function WeeklyTrend({ weeks }: { weeks: InsightsResponse['weeks'] }) {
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
