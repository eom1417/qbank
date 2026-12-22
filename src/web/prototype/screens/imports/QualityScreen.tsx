import { useState, type ReactNode } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Checkbox } from '../../../design-system/components/xr/core/Choice.js';
import { Chips } from '../../../design-system/components/xr/core/Chips.js';
import {
  DataTable,
  EmptyState,
  type Column,
} from '../../../design-system/components/xr/core/Data.js';
import { Badge, Callout } from '../../../design-system/components/xr/core/Feedback.js';
import {
  ClipboardCheck,
  TriangleExclamationPoint,
} from '../../../design-system/components/xr/core/icons.js';
import { Tabs } from '../../../design-system/components/xr/core/Tabs.js';
import { PageHeader } from '../../../design-system/components/xr/shell/AppShell.js';
import { SelectionBar } from '../library/SelectionBar.js';
import { useL, type L } from '../../l10n.js';
import { go } from '../../router.js';
import { useDb } from '../../sim/db.js';
import {
  HELD_REASONS,
  type HeldQuestion,
  type HeldReason,
  type HeldStatus,
} from '../../sim/data-imports.js';
import { updateHeld } from '../../sim/import-actions.js';
import { Duplicates } from './Duplicates.js';
import { reasonName } from './reasons.js';

type Tab = 'held' | 'duplicates';

function columns(l: L, picked: string[], onPick: (id: string) => void): Column<HeldQuestion>[] {
  const reasons = (h: HeldQuestion) => (
    <span className="proto-chiplist">
      {h.reasons.map((r) => (
        <Badge key={r} tone="warning">
          {reasonName(r, l)}
        </Badge>
      ))}
    </span>
  );
  return [
    {
      key: 'pick',
      label: <span className="x-sr">{l('Select', 'تحديد')}</span>,
      render: (h) => (
        <Checkbox
          label={<span className="x-sr">{h.printed}</span>}
          checked={picked.includes(h.id)}
          onChange={() => onPick(h.id)}
        />
      ),
    },
    {
      key: 'no',
      label: l('No. · page', 'الرقم · الصفحة'),
      render: (h) => (
        <a href={`#/imports/edit?id=${h.id}`}>
          <bdi>{`${h.printed} · p. ${h.page}`}</bdi>
        </a>
      ),
    },
    {
      key: 'book',
      label: l('Book', 'الكتاب'),
      secondary: true,
      render: (h) => <bdi>{h.book}</bdi>,
    },
    { key: 'why', label: l('Reasons', 'الأسباب'), render: reasons },
    {
      key: 'v',
      label: l('Version', 'الإصدار'),
      numeric: true,
      secondary: true,
      render: (h) => h.version,
    },
  ];
}

function BulkBar({ ids, onDone }: { ids: string[]; onDone(text: string): void }) {
  const l = useL();
  const set = (status: HeldStatus, text: string) => {
    ids.forEach((id) => updateHeld(id, { status }));
    onDone(text);
  };
  return (
    <SelectionBar count={ids.length}>
      <Button
        size="compact"
        onClick={() => set('deferred', l(`${ids.length} deferred.`, `أُجّل ${ids.length}.`))}
      >
        {l('Defer', 'أجّل')}
      </Button>
      <Button
        size="compact"
        variant="danger"
        onClick={() =>
          set(
            'excluded',
            l(
              `${ids.length} excluded. They stay in the bank, hidden from study.`,
              `استُبعد ${ids.length}. تبقى في البنك ومخفية عن الدراسة.`,
            ),
          )
        }
      >
        {l('Exclude', 'استبعد')}
      </Button>
    </SelectionBar>
  );
}

function NothingHeld() {
  const l = useL();
  return (
    <EmptyState
      icon={ClipboardCheck}
      title={l('Nothing is held', 'لا شيء معلق')}
      body={l('Every imported question is ready.', 'كل الأسئلة المستوردة جاهزة.')}
      action={
        <Button onClick={() => go('#/imports')}>
          {l('Back to imports', 'العودة إلى الاستيراد')}
        </Button>
      }
    />
  );
}

function Held() {
  const l = useL();
  const d = useDb();
  const [reasons, setReasons] = useState<HeldReason[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const held = d.held.filter((h) => h.status === 'held');
  const shown = held.filter((h) => reasons.every((r) => h.reasons.includes(r)));
  const options = HELD_REASONS.map((r) => ({
    value: r,
    label: reasonName(r, l),
    count: held.filter((h) => h.reasons.includes(r)).length,
  })).filter((o) => o.count > 0);
  const pick = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const done = (text: string) => {
    setPicked([]);
    setNotice(text);
  };
  if (held.length === 0) return <NothingHeld />;
  return (
    <>
      <Chips
        label={l('Reasons', 'الأسباب')}
        options={options}
        selected={reasons}
        onChange={setReasons}
      />
      {notice && (
        <p className="proto-hint" role="status">
          {notice}
        </p>
      )}
      {picked.length > 0 && <BulkBar ids={picked} onDone={done} />}
      <DataTable
        caption={l('Held questions', 'الأسئلة المعلقة')}
        columns={columns(l, picked, pick)}
        rows={shown}
        rowKey={(h) => h.id}
        selected={(h) => picked.includes(h.id)}
      />
    </>
  );
}

/** Quality center (S-17): held questions by reason, and duplicate pairs. */
export function QualityScreen({ params }: { params: URLSearchParams }) {
  const l = useL();
  const d = useDb();
  const tab = (params.get('tab') ?? 'held') as Tab;
  const tabs = [
    {
      id: 'held' as const,
      label: l('Held', 'المعلقة'),
      count: d.held.filter((h) => h.status === 'held').length,
    },
    { id: 'duplicates' as const, label: l('Duplicates', 'المكررات') },
  ];
  const panels: Record<Tab, ReactNode> = { held: <Held />, duplicates: <Duplicates /> };
  return (
    <>
      <PageHeader title={l('Quality center', 'مركز الجودة')} />
      <Callout icon={TriangleExclamationPoint} tone="warning">
        {l(
          'Complete structure does not prove the text is faithful to the book. Compare with the page when unsure.',
          'اكتمال البنية لا يثبت مطابقة النص للكتاب. قارن بالصفحة عند الشك.',
        )}
      </Callout>
      <Tabs
        label={l('Quality', 'الجودة')}
        tabs={tabs}
        current={tab}
        onChange={(next) => go(`#/imports/quality?tab=${next}`)}
      >
        {panels[tab] ?? panels.held}
      </Tabs>
    </>
  );
}
