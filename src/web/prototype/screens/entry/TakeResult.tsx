import {
  DataTable,
  EmptyState,
  Stat,
  Stats,
  type Column,
} from '../../../design-system/components/xr/core/Data.js';
import { Hourglass } from '../../../design-system/components/xr/core/icons.js';
import { useFormat, useL } from '../../l10n.js';
import { useDb } from '../../sim/db.js';
import { questionById, resultOf, type Outcome } from '../../sim/sessions.js';
import { StateScreen } from '../StateScreen.js';

interface Line {
  n: number;
  id: string;
  outcome: Outcome;
}

function Answers({ lines }: { lines: Line[] }) {
  const l = useL();
  const word = {
    correct: l('Correct', 'صحيحة'),
    incorrect: l('Incorrect', 'خاطئة'),
    unanswered: l('Unanswered', 'دون إجابة'),
  };
  const cols: Column<Line>[] = [
    { key: 'n', label: '#', numeric: true, render: (r) => r.n },
    {
      key: 'a',
      label: l('Correct answer', 'الإجابة الصحيحة'),
      render: (r) => questionById(r.id).reveal.correct.join(', '),
    },
    { key: 'o', label: l('Your answer', 'إجابتك'), render: (r) => word[r.outcome] },
  ];
  return (
    <DataTable
      caption={l('Answers', 'الإجابات')}
      columns={cols}
      rows={lines}
      rowKey={(r) => String(r.n)}
    />
  );
}

/** A take's result (S-27), shown exactly as far as the link's policy allows. */
export function TakeResult({ params }: { params: URLSearchParams }) {
  const l = useL();
  const f = useFormat();
  const d = useDb();
  const record = d.sessions.find((s) => s.id === params.get('id') && s.kind === 'take');
  const link = d.links.find((x) => x.id === record?.linkId);
  if (!record || !record.finished || !link) return <StateScreen kind="not-found" />;
  if (link.reveal === 'nothing')
    return (
      <main className="proto-take">
        <EmptyState
          icon={Hourglass}
          title={l('Submitted', 'سُلّمت')}
          body={l(
            'Results appear when the person who shared this link releases them.',
            'تظهر النتائج عندما ينشرها صاحب الرابط.',
          )}
        />
      </main>
    );
  const r = resultOf(record);
  const lines = record.questionIds.map((id, i) => ({
    n: i + 1,
    id,
    outcome: r.outcomes[i] ?? 'unanswered',
  }));
  return (
    <main className="proto-take">
      <h1 className="x-page-title">
        <bdi>{link.title}</bdi>
      </h1>
      <Stats label={l('Result', 'النتيجة')}>
        <Stat
          label={l('Score', 'الدرجة')}
          value={f.percent(r.score)}
          detail={l(`${r.correct} of ${r.total} correct`, `${r.correct} صحيحة من ${r.total}`)}
        />
      </Stats>
      {link.reveal === 'answers' && <Answers lines={lines} />}
      <p className="proto-hint">
        {l(
          'You can close this page. Nothing else is kept on this device.',
          'يمكنك إغلاق هذه الصفحة. لا يُحفظ شيء آخر على هذا الجهاز.',
        )}
      </p>
    </main>
  );
}
