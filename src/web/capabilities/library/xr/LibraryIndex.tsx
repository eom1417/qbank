import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';
import type { BankResponse } from '../../../../contracts/library.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Switch } from '../../../design-system/components/xr/core/Choice.js';
import { ConfirmDialog } from '../../../design-system/components/xr/core/Confirm.js';
import {
  DataTable,
  EmptyState,
  type Column,
} from '../../../design-system/components/xr/core/Data.js';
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
  Upload,
} from '../../../design-system/components/xr/core/icons.js';
import { TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { Segmented } from '../../../design-system/components/xr/core/Segmented.js';
import { PageHeader, Row, Rows } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { createBank } from '../api.js';
import type { Collection } from './browse-model.js';
import { collectionCount, NO_COUNTS, useLibraryData, type BankCounts } from './library-data.js';
import { Problem } from './Problem.js';
import { RestoreBank } from './RestoreBank.js';
import { SharedBanks } from './SharedBanks.js';

type Sort = 'name' | 'size';
type T = ReturnType<typeof useI18n>['t'];
type Counts = ReadonlyMap<string, BankCounts>;

function bankColumns(
  t: T,
  counts: Counts,
  studied: (id: string) => string,
): Column<BankResponse>[] {
  const of = (b: BankResponse) => counts.get(b.id) ?? NO_COUNTS;
  const name = (b: BankResponse) => (
    <span className="x-cell-title">
      <a href={`/library/${b.id}`}>
        <bdi>{b.name}</bdi>
      </a>
      {b.archived && <Badge>{t('xr.lib.archived')}</Badge>}
    </span>
  );
  const questions = (b: BankResponse) => {
    const c = of(b);
    return c.held ? fill(t('xr.lib.readyHeld'), { ready: c.ready, held: c.held }) : String(c.ready);
  };
  return [
    { key: 'name', label: t('xr.lib.bank'), render: name },
    {
      key: 'books',
      label: t('xr.lib.books'),
      numeric: true,
      secondary: true,
      render: (b) => of(b).books,
    },
    { key: 'q', label: t('xr.lib.questions'), numeric: true, render: questions },
    { key: 'last', label: t('xr.lib.lastStudied'), secondary: true, render: (b) => studied(b.id) },
  ];
}

function NewBank({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose(): void;
  onCreated(): void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const save = useAction(async () => {
    await createBank({ name: name.trim() });
    setName('');
    onCreated();
  });
  return (
    <>
      <Problem error={save.error} />
      <ConfirmDialog
        open={open}
        title={t('xr.lib.newBank')}
        confirm={t('xr.lib.createBank')}
        cancel={t('xr.lib.cancel')}
        disabled={!name.trim()}
        onConfirm={() => void save.run()}
        onClose={onClose}
      >
        <TextField
          label={t('xr.lib.name')}
          value={name}
          onChange={setName}
          hint={t('xr.lib.nameHint')}
        />
      </ConfirmDialog>
    </>
  );
}

/** A collection's real count across the shown banks. */
function useCollection(bankIds: readonly string[], collection: Collection) {
  const key = bankIds.join(',');
  const load = useCallback(
    () => collectionCount(key ? key.split(',') : [], collection),
    [key, collection],
  );
  const { state } = useQuery(load);
  return state.status === 'ready' ? state.data : undefined;
}

/** The side index: collections and management pages that cut across banks. */
function LibraryIndexLinks({ bankIds }: { bankIds: readonly string[] }) {
  const { t } = useI18n();
  const at = (collection: Collection) => `/library/questions?collection=${collection}`;
  const flagged = useCollection(bankIds, 'flagged');
  const favourites = useCollection(bankIds, 'favourites');
  const notes = useCollection(bankIds, 'notes');
  const unclassified = useCollection(bankIds, 'unclassified');
  return (
    <Rows label={t('xr.lib.collections')}>
      <Row icon={Flag} title={t('xr.lib.flagged')} aside={flagged} href={at('flagged')} />
      <Row icon={Star} title={t('xr.lib.favourites')} aside={favourites} href={at('favourites')} />
      <Row icon={NotebookPen} title={t('xr.lib.notes')} aside={notes} href={at('notes')} />
      <Row
        icon={Tag}
        title={t('xr.lib.unclassified')}
        aside={unclassified}
        href={at('unclassified')}
      />
      <Row icon={FolderTree} title={t('xr.lib.classification')} href="/library/classification" />
      <Row icon={Share2} title={t('xr.lib.sharing')} href="/sharing" />
    </Rows>
  );
}

function Toolbar(props: {
  sort: Sort;
  onSort(next: Sort): void;
  archived: boolean;
  onArchived(next: boolean): void;
}) {
  const { t } = useI18n();
  const sorts = [
    { value: 'name' as const, label: t('xr.lib.sort.name') },
    { value: 'size' as const, label: t('xr.lib.sort.size') },
  ];
  return (
    <div className="x-toolbar x-toolbar--plain">
      <Segmented
        label={t('xr.lib.sort')}
        size="compact"
        value={props.sort}
        segments={sorts}
        onChange={props.onSort}
      />
      <Switch
        label={t('xr.lib.showArchived')}
        checked={props.archived}
        onChange={props.onArchived}
      />
    </div>
  );
}

function BankList({ data }: { data: ReturnType<typeof useLibraryData> & { sort: Sort } }) {
  const { t, locale } = useI18n();
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
  const size = (b: BankResponse) => (data.counts.get(b.id) ?? NO_COUNTS).ready;
  const byName = (a: BankResponse, b: BankResponse) => a.name.localeCompare(b.name);
  const banks = [...(data.banks ?? [])].sort((a, b) =>
    data.sort === 'name' ? byName(a, b) : size(b) - size(a),
  );
  const studied = (id: string) => {
    const at = data.studied.get(id);
    return at ? date.format(new Date(at)) : t('xr.lib.notYet');
  };
  if (data.banks && banks.length === 0)
    return <EmptyState icon={Library} title={t('xr.lib.empty')} body={t('xr.lib.empty.body')} />;
  return (
    <DataTable
      caption={t('xr.lib.banks')}
      columns={bankColumns(t, data.counts, studied)}
      rows={banks}
      rowKey={(b) => b.id}
    />
  );
}

/** Library index (S-05): the owner's banks with real counts, banks shared with the account, and the collections. */
export function LibraryIndex() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [sort, setSort] = useState<Sort>('name');
  const [archived, setArchived] = useState(false);
  const [creating, setCreating] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const data = useLibraryData(archived);
  const actions = (
    <>
      <Button icon={Upload} onClick={() => setRestoring(true)}>
        {t('xr.g5.restore.open.dialog')}
      </Button>
      <Button icon={FileUp} onClick={() => void navigate('/imports')}>
        {t('xr.lib.import')}
      </Button>
      <Button variant="primary" icon={Plus} onClick={() => setCreating(true)}>
        {t('xr.lib.newBank')}
      </Button>
    </>
  );
  const bankIds = (data.banks ?? []).map((b) => b.id);
  return (
    <>
      <PageHeader title={t('xr.lib.title')} actions={actions} />
      <RestoreBank open={restoring} onClose={() => setRestoring(false)} onRestored={data.reload} />
      <Problem error={data.state.status === 'error' ? data.state.error : null} />
      <div className="x-split x-split--detail">
        <div>
          <Toolbar sort={sort} onSort={setSort} archived={archived} onArchived={setArchived} />
          <BankList data={{ ...data, sort }} />
          <SharedBanks />
        </div>
        <aside className="x-side">
          <LibraryIndexLinks bankIds={bankIds} />
        </aside>
      </div>
      <NewBank open={creating} onClose={() => setCreating(false)} onCreated={data.reload} />
    </>
  );
}
