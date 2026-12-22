import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Switch } from '../../../design-system/components/xr/core/Choice.js';
import { ConfirmDialog } from '../../../design-system/components/xr/core/Confirm.js';
import {
  FileUp,
  Flag,
  FolderTree,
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
import { useI18n } from '../../../platform/i18n/i18n.js';
import { createBank } from '../api.js';
import { BankList, type Sort } from './BankList.js';
import type { Collection } from './browse-model.js';
import { collectionCount, useLibraryData } from './library-data.js';
import { Problem } from './Problem.js';
import { RestoreBank } from './RestoreBank.js';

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
          <BankList banks={data.banks} counts={data.counts} studied={data.studied} sort={sort} />
          <div className="x-actions">
            <Button variant="quiet" icon={Upload} onClick={() => setRestoring(true)}>
              {t('xr.g5.restore.open.dialog')}
            </Button>
          </div>
        </div>
        <aside className="x-side">
          <LibraryIndexLinks bankIds={bankIds} />
        </aside>
      </div>
      <NewBank open={creating} onClose={() => setCreating(false)} onCreated={data.reload} />
    </>
  );
}
