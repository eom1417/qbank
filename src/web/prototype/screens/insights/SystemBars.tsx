import { useState } from 'react';
import { BarList } from '../../../design-system/components/xr/core/Charts.js';
import { Segmented } from '../../../design-system/components/xr/core/Segmented.js';
import { useFormat, useL } from '../../l10n.js';
import { useDb } from '../../sim/db.js';
import { byTag, type Answer } from '../../sim/insights.js';

type Level = 'system' | 'category';

/** Accuracy per system or category, weakest first; small groups fold into "Other" (DEC-08). */
export function SystemBars({ answers, min }: { answers: readonly Answer[]; min: number }) {
  const l = useL();
  const d = useDb();
  const f = useFormat();
  const [level, setLevel] = useState<Level>('system');
  const names = {
    other: l(`Other (fewer than ${min} each)`, `أخرى (أقل من ${min} لكل منها)`),
    unclassified: l('Unclassified', 'غير مصنفة'),
  };
  const data = byTag(d, answers, level, min, names).map((g) => {
    const rate = g.answered ? f.percent(g.correct / g.answered) : '—';
    return {
      id: g.id,
      label: g.name,
      value: g.answered ? (g.correct / g.answered) * 100 : 0,
      text: l(`${rate} · ${g.answered} answered`, `${rate} · ${g.answered} مجابة`),
    };
  });
  const levels = [
    { value: 'system' as const, label: l('Systems', 'الأجهزة') },
    { value: 'category' as const, label: l('Categories', 'الفئات') },
  ];
  return (
    <div className="x-chart-frame">
      <Segmented
        label={l('Break down by', 'التقسيم حسب')}
        size="compact"
        value={level}
        segments={levels}
        onChange={(next) => setLevel(next)}
      />
      <BarList label={l('Accuracy', 'الدقة')} data={data} />
    </div>
  );
}
