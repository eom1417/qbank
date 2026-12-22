import { useState } from 'react';
import type { InsightsResponse } from '../../../../contracts/analytics.js';
import { BarList } from '../../../design-system/components/xr/core/Charts.js';
import { Segmented } from '../../../design-system/components/xr/core/Segmented.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { usePercent } from '../../../platform/i18n/percent.js';

type Level = 'systems' | 'categories';
type Group = InsightsResponse['systems'][number];
/** Insights over a period, or one session's result (S-19, S-14): grouped the same way. */
type Groups = Pick<InsightsResponse, 'systems' | 'categories' | 'groupMinimum'>;

/** A group's name: its own, or what "other" and "unclassified" stand for. */
function nameOf(group: Group, minimum: number, t: (key: MessageKey) => string) {
  if (group.group === 'other') return fill(t('xr.insights.other'), { n: minimum });
  return group.group === 'unclassified' ? t('xr.insights.unclassified') : (group.name ?? '');
}

/** Accuracy per system or category, weakest first; small groups fold into "Other" (DEC-08). */
export function SystemBars({ insights, empty }: { insights: Groups; empty?: string }) {
  const { t } = useI18n();
  const percent = usePercent();
  const [level, setLevel] = useState<Level>('systems');
  const data = insights[level].map((g) => {
    const rate = percent(g.accuracy.percent);
    return {
      id: g.id ?? g.group,
      label: nameOf(g, insights.groupMinimum, t),
      value: g.accuracy.percent ?? 0,
      text: fill(t('xr.insights.bar'), { rate, n: g.accuracy.whole }),
    };
  });
  const levels = [
    { value: 'systems' as const, label: t('xr.insights.systems') },
    { value: 'categories' as const, label: t('xr.insights.categories') },
  ];
  return (
    <div className="x-chart-frame">
      <Segmented
        label={t('xr.insights.breakDown')}
        size="compact"
        value={level}
        segments={levels}
        onChange={(next) => setLevel(next)}
      />
      {data.length === 0 ? (
        <p className="x-hint">{empty ?? t('xr.insights.noClasses')}</p>
      ) : (
        <BarList label={t('xr.insights.accuracy')} data={data} />
      )}
    </div>
  );
}
