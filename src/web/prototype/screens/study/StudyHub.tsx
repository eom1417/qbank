import { useState, type ReactNode } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { ConfirmDialog } from '../../../design-system/components/xr/core/Confirm.js';
import {
  DataTable,
  EmptyState,
  type Column,
} from '../../../design-system/components/xr/core/Data.js';
import { Badge, ProgressBar } from '../../../design-system/components/xr/core/Feedback.js';
import { BookOpen, History, Plus } from '../../../design-system/components/xr/core/icons.js';
import { Segmented } from '../../../design-system/components/xr/core/Segmented.js';
import { Tabs } from '../../../design-system/components/xr/core/Tabs.js';
import { PageHeader } from '../../../design-system/components/xr/shell/AppShell.js';
import { useFormat, useL, type L } from '../../l10n.js';
import { go } from '../../router.js';
import { abandonSession } from '../../sim/actions.js';
import { useDb } from '../../sim/db.js';
import { resultOf, type SessionRecord } from '../../sim/sessions.js';
import { IncomingInvites } from './IncomingInvites.js';
import { RoundsList } from './RoundsList.js';

type Tab = 'active' | 'history' | 'rounds' | 'invitations';

type Fmt = ReturnType<typeof useFormat>;

function activeColumns(
  l: L,
  f: Fmt,
  onAbandon: (s: SessionRecord) => void,
): Column<SessionRecord>[] {
  const where = (s: SessionRecord) => {
    const n = s.questionIds.length;
    const label = l(`Question ${s.position + 1} of ${n}`, `السؤال ${s.position + 1} من ${n}`);
    return <ProgressBar value={s.position + 1} max={n} label={label} />;
  };
  const actions = (s: SessionRecord) => (
    <div className="proto-cell-actions">
      <Button size="compact" variant="primary" onClick={() => go(`#/session?id=${s.id}`)}>
        {l('Resume', 'استأنف')}
      </Button>
      <Button size="compact" variant="quiet" onClick={() => onAbandon(s)}>
        {l('Abandon…', 'تخلَّ…')}
      </Button>
    </div>
  );
  return [
    {
      key: 'title',
      label: l('Session', 'الجلسة'),
      render: (s) => (
        <a href={`#/session?id=${s.id}`}>
          <bdi>{s.title}</bdi>
        </a>
      ),
    },
    { key: 'where', label: l('Where you are', 'موضعك'), render: where },
    {
      key: 'started',
      label: l('Started', 'البدء'),
      secondary: true,
      render: (s) => f.date(s.startedAt),
    },
    { key: 'act', label: l('Actions', 'إجراءات'), render: actions },
  ];
}

function historyColumns(l: L, f: Fmt): Column<SessionRecord>[] {
  const accuracy = (s: SessionRecord) => {
    const a = resultOf(s).accuracy;
    return a === null ? '—' : f.percent(a);
  };
  return [
    {
      key: 'date',
      label: l('Date', 'التاريخ'),
      render: (s) => f.date(s.finishedAt ?? s.startedAt),
    },
    {
      key: 'title',
      label: l('Session', 'الجلسة'),
      render: (s) => (
        <a href={`#/results?id=${s.id}`}>
          <bdi>{s.title}</bdi>
        </a>
      ),
    },
    {
      key: 'mode',
      label: l('Mode', 'النمط'),
      secondary: true,
      render: (s) => (s.config.mode === 'tutor' ? l('Tutor', 'تعليمي') : l('Exam', 'اختبار')),
    },
    {
      key: 'n',
      label: l('Questions', 'الأسئلة'),
      numeric: true,
      secondary: true,
      render: (s) => s.questionIds.length,
    },
    {
      key: 'score',
      label: l('Score', 'الدرجة'),
      numeric: true,
      render: (s) => f.percent(resultOf(s).score),
    },
    { key: 'acc', label: l('Accuracy', 'الدقة'), numeric: true, render: accuracy },
  ];
}

function ActiveSessions({ sessions }: { sessions: SessionRecord[] }) {
  const l = useL();
  const f = useFormat();
  const [leaving, setLeaving] = useState<SessionRecord | null>(null);
  if (sessions.length === 0)
    return (
      <EmptyState
        icon={BookOpen}
        title={l('No session in progress', 'لا جلسة قيد التقدم')}
        body={l(
          'Sessions you leave unfinished wait here, at the question you left.',
          'تنتظرك هنا الجلسات غير المكتملة عند السؤال الذي تركته.',
        )}
        action={
          <Button variant="primary" icon={Plus} onClick={() => go('#/study/new')}>
            {l('Start studying', 'ابدأ الدراسة')}
          </Button>
        }
      />
    );
  const cols = activeColumns(l, f, setLeaving);
  return (
    <>
      <DataTable
        caption={l('Sessions in progress', 'الجلسات قيد التقدم')}
        columns={cols}
        rows={sessions}
        rowKey={(s) => s.id}
      />
      <ConfirmDialog
        open={leaving !== null}
        title={l('Abandon this session?', 'التخلي عن هذه الجلسة؟')}
        confirm={l('Abandon', 'تخلَّ')}
        cancel={l('Keep it', 'أبقِها')}
        tone="danger"
        onConfirm={() => leaving && abandonSession(leaving.id)}
        onClose={() => setLeaving(null)}
      >
        <p>
          {l(
            'It is finished as it stands: unanswered questions count as unanswered. Your marks and notes stay.',
            'تُنهى كما هي: تُحسب الأسئلة غير المجابة دون إجابة. تبقى علاماتك وملاحظاتك.',
          )}
        </p>
      </ConfirmDialog>
    </>
  );
}

function HistoryTable({ sessions }: { sessions: SessionRecord[] }) {
  const l = useL();
  const f = useFormat();
  const [mode, setMode] = useState<'all' | 'tutor' | 'exam'>('all');
  const shown = sessions
    .filter((s) => mode === 'all' || s.config.mode === mode)
    .sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0));
  const cols = historyColumns(l, f);
  const modes = [
    { value: 'all' as const, label: l('All', 'الكل') },
    { value: 'tutor' as const, label: l('Tutor', 'تعليمي') },
    { value: 'exam' as const, label: l('Exam', 'اختبار') },
  ];
  return (
    <>
      <div className="proto-toolbar proto-toolbar--plain">
        <Segmented
          label={l('Mode', 'النمط')}
          size="compact"
          value={mode}
          segments={modes}
          onChange={(next) => setMode(next)}
        />
        <Badge icon={History}>{l('Includes simulated history', 'يتضمن سجلًا محاكى')}</Badge>
      </div>
      <DataTable
        caption={l('Finished sessions', 'الجلسات المكتملة')}
        columns={cols}
        rows={shown}
        rowKey={(s) => s.id}
      />
    </>
  );
}

/** Study hub (S-11): what's running, what's done, rounds and invitations. */
export function StudyHub({ params }: { params: URLSearchParams }) {
  const l = useL();
  const d = useDb();
  const tab = (params.get('tab') ?? 'active') as Tab;
  const mine = d.sessions.filter((s) => s.kind !== 'take');
  const active = mine.filter((s) => !s.finished);
  const done = mine.filter((s) => s.finished);
  const fresh = d.incoming.filter((i) => i.status === 'new').length;
  const tabs = [
    { id: 'active' as const, label: l('Active', 'النشطة'), count: active.length },
    { id: 'history' as const, label: l('History', 'السجل'), count: done.length },
    { id: 'rounds' as const, label: l('Rounds', 'الجولات'), count: d.rounds.length },
    { id: 'invitations' as const, label: l('Invitations', 'الدعوات'), count: fresh },
  ];
  const panels: Record<Tab, ReactNode> = {
    active: <ActiveSessions sessions={active} />,
    history: <HistoryTable sessions={done} />,
    rounds: <RoundsList />,
    invitations: <IncomingInvites />,
  };
  return (
    <>
      <PageHeader
        title={l('Study', 'الدراسة')}
        actions={
          <Button variant="primary" icon={Plus} onClick={() => go('#/study/new')}>
            {l('New session', 'جلسة جديدة')}
          </Button>
        }
      />
      <Tabs
        label={l('Study', 'الدراسة')}
        tabs={tabs}
        current={tab}
        onChange={(next) => go(`#/study?tab=${next}`)}
      >
        {panels[tab] ?? panels.active}
      </Tabs>
    </>
  );
}
