import { useState } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Switch } from '../../../design-system/components/xr/core/Choice.js';
import { DataTable, type Column } from '../../../design-system/components/xr/core/Data.js';
import { InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import { Check, Pencil, Play } from '../../../design-system/components/xr/core/icons.js';
import { TextArea } from '../../../design-system/components/xr/core/Inputs.js';
import { PageHeader, PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { QuestionBody } from '../../../design-system/components/xr/study/QuestionBody.js';
import { useFormat, useL, type L } from '../../l10n.js';
import { go } from '../../router.js';
import { startSession } from '../../sim/actions.js';
import { change, useDb, type Db } from '../../sim/db.js';
import { contentOf, entryOf } from '../../sim/content.js';
import { readOnlySession } from '../../sim/read-only.js';
import { outcomeOf, type Marks } from '../../sim/sessions.js';
import { StateScreen } from '../StateScreen.js';

const setMarks = (id: string, patch: Partial<Marks>) =>
  change((d) => ({
    ...d,
    marks: { ...d.marks, [id]: { flag: false, fav: false, note: '', ...d.marks[id], ...patch } },
  }));

function MyMarks({ id }: { id: string }) {
  const l = useL();
  const m = useDb().marks[id] ?? { flag: false, fav: false, note: '' };
  const [note, setNote] = useState(m.note);
  const [saved, setSaved] = useState(false);
  const save = () => {
    setMarks(id, { note });
    setSaved(true);
  };
  return (
    <PageSection title={l('My marks · private', 'علاماتي · خاصة')}>
      <div className="proto-form">
        <Switch
          label={l('Flagged', 'معلَّم')}
          checked={m.flag}
          onChange={(flag) => setMarks(id, { flag })}
        />
        <Switch
          label={l('Favourite', 'مفضل')}
          checked={m.fav}
          onChange={(fav) => setMarks(id, { fav })}
        />
        <TextArea
          label={l('My note', 'ملاحظتي')}
          value={note}
          onChange={(next) => {
            setNote(next);
            setSaved(false);
          }}
        />
        <div className="proto-actions">
          <Button size="compact" onClick={save} disabled={note === m.note}>
            {l('Save note', 'احفظ الملاحظة')}
          </Button>
          {saved && (
            <InlineStatus tone="quiet" icon={Check}>
              {l('Saved', 'حُفظت')}
            </InlineStatus>
          )}
        </div>
      </div>
    </PageSection>
  );
}

interface Attempt {
  key: string;
  at: number;
  title: string;
  outcome: string;
}

function Attempts({ id }: { id: string }) {
  const l = useL();
  const f = useFormat();
  const d = useDb();
  const word = {
    correct: l('Correct', 'صحيحة'),
    incorrect: l('Incorrect', 'خاطئة'),
    unanswered: l('Unanswered', 'دون إجابة'),
  };
  const rows: Attempt[] = d.sessions
    .filter((s) => s.kind !== 'take')
    .flatMap((s) =>
      s.questionIds.map((q, i) => ({ q, i, s })).filter((x) => x.q.split('~')[0] === id),
    )
    .map(({ s, i }) => ({
      key: `${s.id}-${i}`,
      at: s.finishedAt ?? s.startedAt,
      title: s.title,
      outcome: word[outcomeOf(id, s.items[i], s.questions)],
    }));
  const cols: Column<Attempt>[] = [
    { key: 'at', label: l('Date', 'التاريخ'), render: (r) => f.date(r.at) },
    {
      key: 'title',
      label: l('Session', 'الجلسة'),
      secondary: true,
      render: (r) => <bdi>{r.title}</bdi>,
    },
    { key: 'o', label: l('Result', 'النتيجة'), render: (r) => r.outcome },
  ];
  return (
    <PageSection title={l(`My attempts (${rows.length})`, `محاولاتي (${rows.length})`)}>
      <DataTable
        caption={l('My attempts', 'محاولاتي')}
        columns={cols}
        rows={rows.slice(-8).reverse()}
        rowKey={(r) => r.key}
      />
    </PageSection>
  );
}

const versionOf = (d: Db, id: string) =>
  d.edits[id]?.version ?? d.held.find((h) => h.id === id)?.version ?? 1;

const versionLine = (v: number, l: L) =>
  v === 1
    ? l('Version 1 · as imported', 'الإصدار 1 · كما استُورد')
    : l(`Version ${v} · edited`, `الإصدار ${v} · معدَّل`);

/** Question detail (S-08): the reading column with the source explanation, marks and history. */
export function QuestionDetail({ params }: { params: URLSearchParams }) {
  const l = useL();
  const d = useDb();
  const id = params.get('id') ?? '';
  const entry = entryOf(d, id);
  const bank = d.banks.find((b) => b.id === entry?.bankId);
  if (!entry || !bank) return <StateScreen kind="not-found" />;
  const owner = d.role === 'owner' && !bank.sharedBy;
  const study = () =>
    go(
      `#/session?id=${startSession({ kind: 'study', title: entry.printed, config: { mode: 'tutor', timing: 'none', count: 1 }, questionIds: [id] })}`,
    );
  const actions = (
    <>
      {owner && (
        <Button icon={Pencil} onClick={() => go(`#/imports/edit?id=${id}`)}>
          {l('Edit', 'تحرير')}
        </Button>
      )}
      <Button variant="primary" icon={Play} onClick={study}>
        {l('Study this question', 'ادرس هذا السؤال')}
      </Button>
    </>
  );
  return (
    <>
      <PageHeader
        title={`${bank.name} · ${entry.printed}`}
        description={
          owner
            ? versionLine(versionOf(d, id), l)
            : l('Shared with you · read-only', 'مشارك معك · للقراءة فقط')
        }
        actions={actions}
      />
      <div className="proto-split proto-split--detail">
        <div className="proto-reading">
          <QuestionBody session={readOnlySession(contentOf(d, id))} onOpenMedia={() => undefined} />
        </div>
        <aside className="proto-side">
          <MyMarks id={id} />
          <Attempts id={id} />
        </aside>
      </div>
    </>
  );
}
