import { useState } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Switch } from '../../../design-system/components/xr/core/Choice.js';
import {
  DataTable,
  EmptyState,
  type Column,
} from '../../../design-system/components/xr/core/Data.js';
import { ConfirmDialog } from '../../../design-system/components/xr/core/Confirm.js';
import { Badge } from '../../../design-system/components/xr/core/Feedback.js';
import {
  FileUp,
  Flag,
  FolderTree,
  Library,
  NotebookPen,
  Plus,
  Share2,
  Star,
  Tag,
  Users,
} from '../../../design-system/components/xr/core/icons.js';
import { TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { Segmented } from '../../../design-system/components/xr/core/Segmented.js';
import { PageHeader, Row, Rows } from '../../../design-system/components/xr/shell/AppShell.js';
import { useFormat, useL, type L } from '../../l10n.js';
import { go } from '../../router.js';
import { useDb, type Db } from '../../sim/db.js';
import type { Bank } from '../../sim/data-library.js';
import { bankCounts, createBank, lastStudied } from '../../sim/library-actions.js';

type Sort = 'name' | 'size';
type Fmt = ReturnType<typeof useFormat>;

function bankColumns(d: Db, l: L, f: Fmt): Column<Bank>[] {
  const name = (b: Bank) => (
    <span className="proto-cell-title">
      <a href={`#/library/bank?id=${b.id}`}>
        <bdi>{b.name}</bdi>
      </a>
      {b.archived && <Badge>{l('Archived', 'مؤرشف')}</Badge>}
      {b.sharedBy && (
        <Badge tone="accent" icon={Users}>
          {l('Shared with you', 'مشارك معك')}
        </Badge>
      )}
    </span>
  );
  const questions = (b: Bank) => {
    const c = bankCounts(d, b.id);
    return c.held
      ? l(`${c.ready} ready · ${c.held} held`, `${c.ready} جاهزة · ${c.held} معلقة`)
      : String(c.ready);
  };
  const studied = (b: Bank) => {
    const at = lastStudied(d, b.id);
    return at ? f.date(at) : l('Not yet', 'ليس بعد');
  };
  return [
    { key: 'name', label: l('Bank', 'البنك'), render: name },
    {
      key: 'books',
      label: l('Books', 'الكتب'),
      numeric: true,
      secondary: true,
      render: (b) => bankCounts(d, b.id).books,
    },
    { key: 'q', label: l('Questions', 'الأسئلة'), numeric: true, render: questions },
    { key: 'last', label: l('Last studied', 'آخر دراسة'), secondary: true, render: studied },
  ];
}

function NewBank({ open, onClose }: { open: boolean; onClose(): void }) {
  const l = useL();
  const [name, setName] = useState('');
  const save = () => {
    createBank(name.trim());
    setName('');
  };
  return (
    <ConfirmDialog
      open={open}
      title={l('New bank', 'بنك جديد')}
      confirm={l('Create bank', 'أنشئ البنك')}
      cancel={l('Cancel', 'إلغاء')}
      disabled={!name.trim()}
      onConfirm={save}
      onClose={onClose}
    >
      <TextField
        label={l('Name', 'الاسم')}
        value={name}
        onChange={setName}
        hint={l('You can rename it later.', 'يمكنك تغييره لاحقًا.')}
      />
    </ConfirmDialog>
  );
}

/** The side index: collections and management pages that cut across banks. */
function LibraryIndexLinks({ owner }: { owner: boolean }) {
  const l = useL();
  const d = useDb();
  const count = (key: 'flag' | 'fav') => Object.values(d.marks).filter((m) => m[key]).length;
  const notes = Object.values(d.marks).filter((m) => m.note.trim()).length;
  const unclassified = Object.values(d.assignments).filter((t) => t.length === 0).length;
  return (
    <Rows label={l('Collections', 'المجموعات')}>
      <Row
        icon={Flag}
        title={l('Flagged', 'المعلَّمة')}
        aside={count('flag')}
        href="#/library/questions?collection=flagged"
      />
      <Row
        icon={Star}
        title={l('Favourites', 'المفضلة')}
        aside={count('fav')}
        href="#/library/questions?collection=favourites"
      />
      <Row
        icon={NotebookPen}
        title={l('Notes', 'الملاحظات')}
        aside={notes}
        href="#/library/questions?collection=notes"
      />
      {owner && (
        <Row
          icon={Tag}
          title={l('Unclassified', 'غير مصنفة')}
          aside={unclassified}
          href="#/library/questions?collection=unclassified"
        />
      )}
      {owner && (
        <Row
          icon={FolderTree}
          title={l('Classification', 'التصنيف')}
          href="#/library/classification"
        />
      )}
      {owner && <Row icon={Share2} title={l('Sharing', 'المشاركة')} href="#/library/sharing" />}
    </Rows>
  );
}

function Toolbar(props: {
  owner: boolean;
  sort: Sort;
  onSort(next: Sort): void;
  archived: boolean;
  onArchived(next: boolean): void;
}) {
  const l = useL();
  const sorts = [
    { value: 'name' as const, label: l('Name', 'الاسم') },
    { value: 'size' as const, label: l('Size', 'الحجم') },
  ];
  return (
    <div className="proto-toolbar proto-toolbar--plain">
      <Segmented
        label={l('Sort', 'الترتيب')}
        size="compact"
        value={props.sort}
        segments={sorts}
        onChange={(next) => props.onSort(next)}
      />
      {props.owner && (
        <Switch
          label={l('Show archived', 'أظهر المؤرشف')}
          checked={props.archived}
          onChange={props.onArchived}
        />
      )}
    </div>
  );
}

function BankList({ owner }: { owner: boolean }) {
  const l = useL();
  const f = useFormat();
  const d = useDb();
  const [sort, setSort] = useState<Sort>('name');
  const [archived, setArchived] = useState(false);
  const size = (b: Bank) => bankCounts(d, b.id).ready;
  const banks = d.banks
    .filter((b) => (owner ? archived || !b.archived : b.sharedBy !== null))
    .sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : size(b) - size(a)));
  return (
    <div>
      <Toolbar
        owner={owner}
        sort={sort}
        onSort={setSort}
        archived={archived}
        onArchived={setArchived}
      />
      {banks.length === 0 && (
        <EmptyState
          icon={Library}
          title={l('No banks yet', 'لا بنوك بعد')}
          body={l('Upload a book to create your first bank.', 'ارفع كتابًا لإنشاء أول بنك.')}
        />
      )}
      {banks.length > 0 && (
        <DataTable
          caption={l('Banks', 'البنوك')}
          columns={bankColumns(d, l, f)}
          rows={banks}
          rowKey={(b) => b.id}
        />
      )}
    </div>
  );
}

/** Library index (S-05): banks and books, collections; invitees see only what was shared. */
export function LibraryIndex() {
  const l = useL();
  const owner = useDb().role === 'owner';
  const [creating, setCreating] = useState(false);
  const actions = owner ? (
    <>
      <Button icon={FileUp} onClick={() => go('#/imports')}>
        {l('Import', 'استيراد')}
      </Button>
      <Button variant="primary" icon={Plus} onClick={() => setCreating(true)}>
        {l('New bank', 'بنك جديد')}
      </Button>
    </>
  ) : undefined;
  const readOnly = l(
    'Banks shared with you. Read-only: you can study them; your marks stay private.',
    'بنوك مشاركة معك. للقراءة فقط: يمكنك دراستها وعلاماتك خاصة بك.',
  );
  return (
    <>
      <PageHeader
        title={l('Library', 'المكتبة')}
        description={owner ? undefined : readOnly}
        actions={actions}
      />
      <div className="proto-split proto-split--detail">
        <BankList owner={owner} />
        <aside className="proto-side">
          <LibraryIndexLinks owner={owner} />
        </aside>
      </div>
      <NewBank open={creating} onClose={() => setCreating(false)} />
    </>
  );
}
