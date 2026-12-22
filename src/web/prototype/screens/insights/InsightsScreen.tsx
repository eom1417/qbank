import { useState } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { TrendChart, type TrendPoint } from '../../../design-system/components/xr/core/Charts.js';
import {
  EmptyState,
  Stat,
  Stats,
  type Column,
} from '../../../design-system/components/xr/core/Data.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { ChartLine, Info, Play } from '../../../design-system/components/xr/core/icons.js';
import { SelectField } from '../../../design-system/components/xr/core/Inputs.js';
import { Segmented } from '../../../design-system/components/xr/core/Segmented.js';
import { PageHeader, PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useFormat, useL, type L } from '../../l10n.js';
import { go } from '../../router.js';
import { useDb, type Db } from '../../sim/db.js';
import { answersOf, summary, weekly, type Answer } from '../../sim/insights.js';
import { studyBanks } from '../../sim/pool.js';
import { DueForecast } from './DueForecast.js';
import { SystemBars } from './SystemBars.js';

type Range = 'all' | '30' | '7';
const MIN_ANSWERS = 20;

function Filters(props: {
  range: Range;
  bank: string;
  onRange(r: Range): void;
  onBank(b: string): void;
}) {
  const l = useL();
  const d = useDb();
  const banks = [
    { value: '', label: l('All banks', 'كل البنوك') },
    ...studyBanks(d).map((b) => ({ value: b.id, label: b.name })),
  ];
  const ranges = [
    { value: 'all' as const, label: l('All time', 'كل الوقت') },
    { value: '30' as const, label: l('30 days', '30 يومًا') },
    { value: '7' as const, label: l('7 days', '7 أيام') },
  ];
  return (
    <div className="proto-filter-row">
      <Segmented
        label={l('Period', 'الفترة')}
        segments={ranges}
        value={props.range}
        onChange={(v) => props.onRange(v)}
      />
      <SelectField
        label={l('Bank', 'البنك')}
        value={props.bank}
        options={banks}
        onChange={(v) => props.onBank(v)}
      />
    </div>
  );
}

function Totals({ d, answers }: { d: Db; answers: readonly Answer[] }) {
  const l = useL();
  const f = useFormat();
  const s = summary(
    answers,
    d.sessions.filter((x) => x.finished && x.kind !== 'take'),
  );
  return (
    <Stats label={l('Totals', 'المجاميع')}>
      <Stat
        label={l('Answered', 'المُجاب')}
        value={s.answered}
        detail={l(`of ${s.total} seen`, `من ${s.total} معروضة`)}
      />
      <Stat
        label={l('Accuracy', 'الدقة')}
        value={s.answered ? f.percent(s.correct / s.answered) : '—'}
        detail={l('correct ÷ answered', 'الصحيحة ÷ المُجابة')}
      />
      <Stat label={l('Unique questions', 'أسئلة فريدة')} value={s.unique} />
      <Stat
        label={l('Study time · all banks', 'وقت الدراسة · كل البنوك')}
        value={f.minutes(s.seconds)}
      />
    </Stats>
  );
}

function trendColumns(l: L): Column<TrendPoint>[] {
  return [
    { key: 'w', label: l('Week of', 'أسبوع'), render: (p) => p.label },
    {
      key: 'v',
      label: l('Accuracy', 'الدقة'),
      numeric: true,
      render: (p) => `${Math.round(p.value)}%`,
    },
    { key: 'n', label: l('Answered', 'المُجاب'), numeric: true, render: (p) => p.n },
  ];
}

function Trend({ answers }: { answers: readonly Answer[] }) {
  const l = useL();
  const f = useFormat();
  const points = weekly(answers).map((w) => ({
    label: f.date(w.start),
    value: (w.correct / w.answered) * 100,
    n: w.answered,
  }));
  const labels = { chart: l('Chart', 'رسم'), table: l('Table', 'جدول'), view: l('View', 'العرض') };
  if (points.length < 2)
    return (
      <p className="proto-hint">
        {l(
          'A trend needs answers in at least two weeks.',
          'يحتاج الاتجاه إلى إجابات في أسبوعين على الأقل.',
        )}
      </p>
    );
  return (
    <TrendChart
      label={l('Weekly accuracy', 'الدقة الأسبوعية')}
      points={points}
      describe={(p) =>
        l(
          `Week of ${p.label}: ${Math.round(p.value)}% of ${p.n} answered`,
          `أسبوع ${p.label}: ${Math.round(p.value)}% من ${p.n} مُجابة`,
        )
      }
      columns={trendColumns(l)}
      labels={labels}
    />
  );
}

function NotEnough({ answered }: { answered: number }) {
  const l = useL();
  return (
    <EmptyState
      icon={ChartLine}
      title={l('Not enough answers yet', 'لا توجد إجابات كافية بعد')}
      body={l(
        `Trends and weak areas appear after ${MIN_ANSWERS} answers in this period. You have ${answered}.`,
        `تظهر الاتجاهات ونقاط الضعف بعد ${MIN_ANSWERS} إجابة في هذه الفترة. لديك ${answered}.`,
      )}
      action={
        <Button variant="primary" icon={Play} onClick={() => go('#/study/new')}>
          {l('Start a session', 'ابدأ جلسة')}
        </Button>
      }
    />
  );
}

function Analysis({ answers }: { answers: readonly Answer[] }) {
  const l = useL();
  const answered = answers.filter((a) => a.outcome !== 'unanswered').length;
  if (answered < MIN_ANSWERS) return <NotEnough answered={answered} />;
  return (
    <>
      <PageSection title={l('Weekly accuracy', 'الدقة الأسبوعية')}>
        <Trend answers={answers} />
      </PageSection>
      <PageSection title={l('Weak areas · lowest accuracy first', 'نقاط الضعف · الأقل دقة أولًا')}>
        <SystemBars answers={answers} min={5} />
      </PageSection>
    </>
  );
}

function HistoryLink({ d }: { d: Db }) {
  const l = useL();
  const n = d.sessions.filter((s) => s.finished).length;
  return (
    <PageSection
      title={l('Session history', 'سجل الجلسات')}
      actions={<a href="#/study?tab=history">{l('All sessions', 'كل الجلسات')}</a>}
    >
      <p className="proto-hint">{l(`${n} finished sessions.`, `${n} جلسة منتهية.`)}</p>
    </PageSection>
  );
}

/** Insights (S-19): totals, weekly accuracy, weakest systems, due forecast. Own data only. */
export function InsightsScreen() {
  const l = useL();
  const d = useDb();
  const [range, setRange] = useState<Range>('all');
  const [bank, setBank] = useState('');
  const answers = answersOf(d, range === 'all' ? null : Number(range), bank || null);
  return (
    <>
      <PageHeader
        title={l('Insights', 'الأداء')}
        description={l(
          'Your own results only. No comparison with other learners.',
          'نتائجك وحدك. لا مقارنة بمتعلمين آخرين.',
        )}
      />
      <Callout icon={Info}>
        {l(
          'Simulated data: these figures come from the prototype’s synthetic sessions.',
          'بيانات محاكاة: هذه الأرقام من جلسات النموذج الاصطناعية.',
        )}
      </Callout>
      <Filters range={range} bank={bank} onRange={setRange} onBank={setBank} />
      <Totals d={d} answers={answers} />
      <Analysis answers={answers} />
      <DueForecast answers={answers} />
      <HistoryLink d={d} />
    </>
  );
}
