import { useState } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Checkbox } from '../../../design-system/components/xr/core/Choice.js';
import {
  DataTable,
  EmptyState,
  type Column,
} from '../../../design-system/components/xr/core/Data.js';
import { Badge } from '../../../design-system/components/xr/core/Feedback.js';
import {
  Flag,
  NotebookPen,
  Play,
  Search,
  Star,
} from '../../../design-system/components/xr/core/icons.js';
import { SelectField } from '../../../design-system/components/xr/core/Inputs.js';
import { arQuestions, enQuestions } from '../../count-words.js';
import { SelectionBar } from './SelectionBar.js';
import { useL, type L } from '../../l10n.js';
import { go } from '../../router.js';
import { startSession } from '../../sim/actions.js';
import { applyFilter, browseRows, type BrowseFilter, type BrowseRow } from '../../sim/browse.js';
import { entryOf } from '../../sim/content.js';
import { useDb, type Db } from '../../sim/db.js';
import { assign, setFlag } from '../../sim/library-actions.js';
import { BrowseFilters } from './BrowseFilters.js';

function statusBadge(r: BrowseRow, l: L) {
  if (r.status === 'ready') return <Badge tone="success">{l('Ready', 'جاهزة')}</Badge>;
  if (r.status === 'held') return <Badge tone="warning">{l('Held', 'معلقة')}</Badge>;
  return (
    <Badge>{r.status === 'excluded' ? l('Excluded', 'مستبعدة') : l('Deferred', 'مؤجلة')}</Badge>
  );
}

function marksOf(r: BrowseRow, l: L) {
  return (
    <span className="proto-marks">
      {r.flag && <Flag className="x-icon x-icon--s" aria-label={l('Flagged', 'معلَّمة')} />}
      {r.fav && <Star className="x-icon x-icon--s" aria-label={l('Favourite', 'مفضلة')} />}
      {r.note && (
        <NotebookPen className="x-icon x-icon--s" aria-label={l('Has a note', 'لها ملاحظة')} />
      )}
    </span>
  );
}

function columns(d: Db, l: L, picked: string[], onPick: (id: string) => void): Column<BrowseRow>[] {
  const href = (r: BrowseRow) =>
    r.status === 'ready' ? `#/library/question?id=${r.id}` : `#/imports/edit?id=${r.id}`;
  const tagNames = (r: BrowseRow) =>
    r.tags.map((t) => d.tags.find((x) => x.id === t)?.name ?? t).join(', ') ||
    l('Unclassified', 'غير مصنفة');
  return [
    {
      key: 'pick',
      label: <span className="x-sr">{l('Select', 'تحديد')}</span>,
      render: (r) => (
        <Checkbox
          label={<span className="x-sr">{r.printed}</span>}
          checked={picked.includes(r.id)}
          onChange={() => onPick(r.id)}
        />
      ),
    },
    {
      key: 'q',
      label: l('Question', 'السؤال'),
      render: (r) => (
        <a href={href(r)} lang={r.lang} className="proto-excerpt">
          <bdi>{r.excerpt}</bdi>
        </a>
      ),
    },
    { key: 'printed', label: l('No.', 'الرقم'), render: (r) => <bdi>{r.printed}</bdi> },
    {
      key: 'book',
      label: l('Book', 'الكتاب'),
      secondary: true,
      render: (r) => <bdi>{`${r.book} (${r.year})`}</bdi>,
    },
    {
      key: 'tags',
      label: l('Classification', 'التصنيف'),
      secondary: true,
      render: (r) => <bdi>{tagNames(r)}</bdi>,
    },
    { key: 'status', label: l('Status', 'الحالة'), render: (r) => statusBadge(r, l) },
    { key: 'marks', label: l('Marks', 'العلامات'), render: (r) => marksOf(r, l) },
  ];
}

function Classify({ ids, onDone }: { ids: string[]; onDone(): void }) {
  const l = useL();
  const d = useDb();
  const [tag, setTag] = useState('');
  const tags = [
    { value: '', label: l('Choose a classification', 'اختر تصنيفًا') },
    ...d.tags.map((t) => ({ value: t.id, label: t.name })),
  ];
  const add = () => {
    assign(ids, tag);
    onDone();
  };
  return (
    <>
      <SelectField
        label={l('Add to classification', 'أضف إلى تصنيف')}
        value={tag}
        options={tags}
        onChange={setTag}
      />
      <Button size="compact" disabled={!tag} onClick={add}>
        {l('Add', 'أضف')}
      </Button>
    </>
  );
}

function BulkBar({ ids, onDone }: { ids: string[]; onDone(): void }) {
  const l = useL();
  const d = useDb();
  const owner = d.role === 'owner';
  const ready = ids.filter((id) => entryOf(d, id));
  const study = () => {
    const title = l(`Selected · ${ready.length}`, `المحدد · ${ready.length}`);
    const config = { mode: 'tutor' as const, timing: 'none' as const, count: ready.length };
    go(`#/session?id=${startSession({ kind: 'study', title, config, questionIds: ready })}`);
  };
  const flag = () => {
    setFlag(ready, true);
    onDone();
  };
  return (
    <SelectionBar count={ids.length}>
      {owner && <Classify ids={ready} onDone={onDone} />}
      <Button size="compact" icon={Flag} onClick={flag}>
        {l('Flag', 'علِّم')}
      </Button>
      <Button
        size="compact"
        variant="primary"
        icon={Play}
        disabled={ready.length === 0}
        onClick={study}
      >
        {l('Study selected', 'ادرس المحدد')}
      </Button>
    </SelectionBar>
  );
}

/** Search results with selection and bulk actions; held rows open in the editor. */
export function QuestionTable({ initial, bankId }: { initial: BrowseFilter; bankId?: string }) {
  const l = useL();
  const d = useDb();
  const [filter, setFilter] = useState<BrowseFilter>(bankId ? { ...initial, bankId } : initial);
  const [picked, setPicked] = useState<string[]>([]);
  const rows = applyFilter(browseRows(d), filter);
  const pick = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  return (
    <>
      <BrowseFilters filter={filter} onFilter={setFilter} fixedBank={Boolean(bankId)} />
      <p className="proto-hint x-tnum" role="status">
        {l(`${enQuestions(rows.length)}`, `${arQuestions(rows.length)}`)}
      </p>
      {picked.length > 0 && <BulkBar ids={picked} onDone={() => setPicked([])} />}
      {rows.length === 0 && (
        <EmptyState
          icon={Search}
          title={l('No questions match', 'لا أسئلة مطابقة')}
          body={l('Remove a filter or try other words.', 'أزل مرشحًا أو جرّب كلمات أخرى.')}
        />
      )}
      {rows.length > 0 && (
        <DataTable
          caption={l('Questions', 'الأسئلة')}
          columns={columns(d, l, picked, pick)}
          rows={rows}
          rowKey={(r) => r.id}
          selected={(r) => picked.includes(r.id)}
        />
      )}
    </>
  );
}
