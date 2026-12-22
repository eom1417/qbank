import { useState, type ReactNode } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import {
  DataTable,
  EmptyState,
  Stat,
  Stats,
  type Column,
} from '../../../design-system/components/xr/core/Data.js';
import { Badge, Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { Info, Inbox } from '../../../design-system/components/xr/core/icons.js';
import { Tabs } from '../../../design-system/components/xr/core/Tabs.js';
import { PageHeader } from '../../../design-system/components/xr/shell/AppShell.js';
import { useL } from '../../l10n.js';
import { useDb } from '../../sim/db.js';
import { isActive, jobView } from '../../sim/import-actions.js';
import { useJobClock } from '../../sim/use-jobs.js';
import { ImportQueue } from '../imports/ImportQueue.js';

type Tab = 'resets' | 'feedback' | 'queue' | 'status';

interface Item {
  id: string;
  who: string;
  what: string;
}

/** An inbox the operator empties one item at a time. */
function InboxTable(props: {
  items: Item[];
  caption: string;
  what: string;
  done: string;
  onDone(id: string): void;
}) {
  const l = useL();
  const cols: Column<Item>[] = [
    { key: 'who', label: l('Account', 'الحساب'), render: (r) => <bdi>{r.who}</bdi> },
    { key: 'what', label: props.what, render: (r) => r.what },
    {
      key: 'act',
      label: <span className="x-sr">{l('Actions', 'إجراءات')}</span>,
      render: (r) => (
        <Button size="compact" onClick={() => props.onDone(r.id)}>
          {props.done}
        </Button>
      ),
    },
  ];
  if (props.items.length === 0)
    return <EmptyState icon={Inbox} title={l('Nothing waiting', 'لا شيء بالانتظار')} />;
  return (
    <DataTable caption={props.caption} columns={cols} rows={props.items} rowKey={(r) => r.id} />
  );
}

function Status() {
  const l = useL();
  const now = useJobClock(5000);
  const active = useDb().jobs.filter((j) => isActive(jobView(j, now))).length;
  const up = <Badge tone="success">{l('Working', 'يعمل')}</Badge>;
  return (
    <Stats label={l('Service status', 'حالة الخدمة')}>
      <Stat label={l('Application', 'التطبيق')} value={up} />
      <Stat label={l('Database', 'قاعدة البيانات')} value={up} />
      <Stat label={l('Imports in progress', 'استيرادات قيد التنفيذ')} value={active} />
    </Stats>
  );
}

function Resets() {
  const l = useL();
  const [items, setItems] = useState<Item[]>([
    { id: 'r1', who: 'learner.two@example.test', what: l('Asked 2 hours ago', 'طُلب قبل ساعتين') },
    { id: 'r2', who: 'learner.four@example.test', what: l('Asked yesterday', 'طُلب أمس') },
  ]);
  return (
    <InboxTable
      items={items}
      caption={l('Password reset requests', 'طلبات إعادة التعيين')}
      what={l('Request', 'الطلب')}
      done={l('Send link', 'أرسل الرابط')}
      onDone={(id) => setItems((x) => x.filter((i) => i.id !== id))}
    />
  );
}

function FeedbackInbox() {
  const l = useL();
  const [items, setItems] = useState<Item[]>([
    {
      id: 'f1',
      who: 'learner.one@example.test',
      what: l(
        'The table in Q 130 is hard to read on my phone.',
        'الجدول في س 130 صعب القراءة على هاتفي.',
      ),
    },
  ]);
  return (
    <InboxTable
      items={items}
      caption={l('Feedback', 'الملاحظات')}
      what={l('Message', 'الرسالة')}
      done={l('Mark handled', 'علّم كمعالَجة')}
      onDone={(id) => setItems((x) => x.filter((i) => i.id !== id))}
    />
  );
}

const PANELS: Record<Tab, () => ReactNode> = {
  resets: () => <Resets />,
  feedback: () => <FeedbackInbox />,
  queue: () => <ImportQueue />,
  status: () => <Status />,
};

/** Operator console (S-24): requests, feedback, queue and status. Operators only (DEC-40). */
export function OperatorScreen() {
  const l = useL();
  const [tab, setTab] = useState<Tab>('resets');
  const tabs = [
    { id: 'resets' as const, label: l('Reset requests', 'طلبات التعيين') },
    { id: 'feedback' as const, label: l('Feedback', 'الملاحظات') },
    { id: 'queue' as const, label: l('Queue', 'قائمة الانتظار') },
    { id: 'status' as const, label: l('Status', 'الحالة') },
  ];
  return (
    <>
      <PageHeader title={l('Operator', 'المشغّل')} />
      <Callout icon={Info}>
        {l(
          'Simulated: these requests and figures are invented.',
          'محاكاة: هذه الطلبات والأرقام مختلقة.',
        )}
      </Callout>
      <Tabs label={l('Operator', 'المشغّل')} tabs={tabs} current={tab} onChange={(t) => setTab(t)}>
        {PANELS[tab]()}
      </Tabs>
    </>
  );
}
