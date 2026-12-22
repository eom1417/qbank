import { Button } from '../../../design-system/components/xr/core/Button.js';
import {
  DataTable,
  Stat,
  Stats,
  type Column,
} from '../../../design-system/components/xr/core/Data.js';
import { Badge, Callout } from '../../../design-system/components/xr/core/Feedback.js';
import {
  CircleCheck,
  CircleX,
  Flag,
  House,
  Info,
  Minus,
  RotateCcw,
} from '../../../design-system/components/xr/core/icons.js';
import { PageHeader, PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useFormat, useL, type L } from '../../l10n.js';
import { go } from '../../router.js';
import { retryIncorrect, subsetOf } from '../../sim/actions.js';
import { useDb, type Db } from '../../sim/db.js';
import { entryOf } from '../../sim/content.js';
import { SystemBars } from '../insights/SystemBars.js';
import { questionIn, resultOf, type Outcome, type SessionRecord } from '../../sim/sessions.js';
import { StateScreen } from '../StateScreen.js';

interface QRow {
  position: number;
  id: string;
  outcome: Outcome;
  chosen: string;
  correct: string;
  flagged: boolean;
}

function OutcomeWord({ outcome }: { outcome: Outcome }) {
  const l = useL();
  if (outcome === 'correct')
    return (
      <Badge tone="success" icon={CircleCheck}>
        {l('Correct', 'صحيحة')}
      </Badge>
    );
  if (outcome === 'incorrect')
    return (
      <Badge tone="danger" icon={CircleX}>
        {l('Incorrect', 'خاطئة')}
      </Badge>
    );
  return <Badge icon={Minus}>{l('Unanswered', 'دون إجابة')}</Badge>;
}

function columns(d: Db, record: SessionRecord, l: L): Column<QRow>[] {
  return [
    {
      key: 'n',
      label: '#',
      numeric: true,
      render: (r) => <a href={`#/session?id=${record.id}&at=${r.position}`}>{r.position + 1}</a>,
    },
    {
      key: 'printed',
      label: l('Printed no.', 'الرقم المطبوع'),
      secondary: true,
      render: (r) => <bdi>{entryOf(d, r.id)?.printed ?? ''}</bdi>,
    },
    {
      key: 'result',
      label: l('Result', 'النتيجة'),
      render: (r) => <OutcomeWord outcome={r.outcome} />,
    },
    { key: 'mine', label: l('Your answer', 'إجابتك'), render: (r) => r.chosen || '—' },
    { key: 'key', label: l('Correct answer', 'الإجابة الصحيحة'), render: (r) => r.correct },
    {
      key: 'flag',
      label: l('Flag', 'علامة'),
      secondary: true,
      render: (r) =>
        r.flagged ? <Flag className="x-icon x-icon--s" aria-label={l('Flagged', 'معلَّم')} /> : null,
    },
  ];
}

function Figures({ record }: { record: SessionRecord }) {
  const l = useL();
  const f = useFormat();
  const r = resultOf(record);
  const answered = r.correct + r.incorrect;
  return (
    <Stats label={l('Session result', 'نتيجة الجلسة')}>
      <Stat
        label={l('Score', 'الدرجة')}
        value={f.percent(r.score)}
        detail={l(
          `${r.correct} correct ÷ all ${r.total}`,
          `${r.correct} صحيحة ÷ كل الأسئلة ${r.total}`,
        )}
      />
      <Stat
        label={l('Accuracy', 'الدقة')}
        value={r.accuracy === null ? '—' : f.percent(r.accuracy)}
        detail={l(
          `${r.correct} correct ÷ ${answered} answered`,
          `${r.correct} صحيحة ÷ ${answered} مجابة`,
        )}
      />
      <Stat
        label={l('Correct · Incorrect · Unanswered', 'صحيحة · خاطئة · دون إجابة')}
        value={`${r.correct} · ${r.incorrect} · ${r.unanswered}`}
        detail={l('Withdrawn: 0 · not scored', 'المسحوبة: 0 · لا تُحتسب')}
      />
      <Stat
        label={l('Time', 'الوقت')}
        value={f.minutes(r.seconds)}
        detail={l(
          `about ${Math.round(r.seconds / Math.max(1, r.total))} s per question`,
          `نحو ${Math.round(r.seconds / Math.max(1, r.total))} ث لكل سؤال`,
        )}
      />
    </Stats>
  );
}

function Breakdown({ record }: { record: SessionRecord }) {
  const l = useL();
  const answers = record.questionIds.map((id, i) => ({
    questionId: id,
    outcome: resultOf(record).outcomes[i] ?? 'unanswered',
    at: 0,
  }));
  return (
    <PageSection title={l('Accuracy · weakest first', 'الدقة · الأضعف أولًا')}>
      <SystemBars answers={answers} min={3} />
    </PageSection>
  );
}

function NextSteps({ record }: { record: SessionRecord }) {
  const l = useL();
  const wrong = subsetOf(record, 'incorrect').length;
  const flagged = subsetOf(record, 'flagged').length;
  const retry = () =>
    go(
      `#/session?id=${retryIncorrect(record, l(`Retry incorrect · ${wrong}`, `إعادة الخاطئة · ${wrong}`))}`,
    );
  return (
    <div className="proto-actions">
      <Button
        variant="primary"
        icon={CircleX}
        disabled={wrong === 0}
        onClick={() => go(`#/session?id=${record.id}&filter=incorrect`)}
      >
        {l(`Review incorrect (${wrong})`, `راجع الخاطئة (${wrong})`)}
      </Button>
      <Button
        icon={Flag}
        disabled={flagged === 0}
        onClick={() => go(`#/session?id=${record.id}&filter=flagged`)}
      >
        {l(`Review flagged (${flagged})`, `راجع المعلَّمة (${flagged})`)}
      </Button>
      <Button icon={RotateCcw} disabled={wrong === 0} onClick={retry}>
        {l('New session from incorrect', 'جلسة جديدة من الخاطئة')}
      </Button>
      <Button variant="quiet" icon={House} onClick={() => go('#/')}>
        {l('Back to Home', 'العودة للرئيسية')}
      </Button>
    </div>
  );
}

/** Results (S-14): score and accuracy with their formulas, breakdown, every question. */
export function Results({ params }: { params: URLSearchParams }) {
  const l = useL();
  const f = useFormat();
  const d = useDb();
  const record = d.sessions.find((s) => s.id === params.get('id'));
  if (!record || !record.finished || record.kind === 'take')
    return <StateScreen kind="not-found" />;
  const r = resultOf(record);
  const rows: QRow[] = record.questionIds.map((id, i) => ({
    position: i,
    id,
    outcome: r.outcomes[i] ?? 'unanswered',
    chosen: (record.items[i]?.chosen ?? []).join(', '),
    correct: questionIn(record.questions, id).reveal.correct.join(', '),
    flagged: record.items[i]?.flag.on ?? false,
  }));
  return (
    <>
      <PageHeader
        title={l('Results', 'النتائج')}
        description={`${record.title} · ${f.date(record.finishedAt ?? record.startedAt)}`}
      />
      {record.id.startsWith('hist-') && (
        <Callout icon={Info}>
          {l(
            'Simulated history: these answers were generated for the prototype.',
            'سجل محاكى: وُلّدت هذه الإجابات للنموذج.',
          )}
        </Callout>
      )}
      <Figures record={record} />
      <NextSteps record={record} />
      <Breakdown record={record} />
      <PageSection title={l('Every question', 'كل الأسئلة')}>
        <DataTable
          caption={l('Questions in this session', 'أسئلة هذه الجلسة')}
          columns={columns(d, record, l)}
          rows={rows}
          rowKey={(row) => String(row.position)}
        />
      </PageSection>
    </>
  );
}
