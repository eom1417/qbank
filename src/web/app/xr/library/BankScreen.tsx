import { useCallback, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import type { BankResponse } from '../../../../contracts/library.js';
import { fetchBank, setBankArchived, updateBank } from '../../../capabilities/library/api.js';
import { BankBooks } from '../../../capabilities/library/xr/BankBooks.js';
import {
  BankActivity,
  BankClassification,
  BankSharing,
} from '../../../capabilities/library/xr/BankTabs.js';
import { NO_FILTER } from '../../../capabilities/library/xr/browse-model.js';
import { DeleteBank } from '../../../capabilities/library/xr/DeleteBank.js';
import { countsOf, type BankCounts } from '../../../capabilities/library/xr/library-data.js';
import { RenameBank } from '../../../capabilities/library/xr/RenameBank.js';
import { fetchSources } from '../../../capabilities/sources/api.js';
import { startStudy } from '../../../capabilities/study/api.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Ellipsis, Play } from '../../../design-system/components/xr/core/icons.js';
import { Menu } from '../../../design-system/components/xr/core/Menu.js';
import { Tabs } from '../../../design-system/components/xr/core/Tabs.js';
import { PageHeader } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { QuestionTable } from './QuestionTable.js';
import { Problem } from '../../../capabilities/library/xr/Problem.js';

type Tab = 'books' | 'questions' | 'classification' | 'sharing' | 'activity';
type T = ReturnType<typeof useI18n>['t'];
type Sources = Awaited<ReturnType<typeof fetchSources>>['sources'];

/** A session holds at most 200 questions (StartSessionRequest). */
const SESSION_MAX = 200;

function Overflow(props: {
  bank: BankResponse;
  onRename(): void;
  onDelete(): void;
  onArchive(): void;
}) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { bank } = props;
  const items = [
    { id: 'rename', label: t('xr.bank.rename'), onSelect: props.onRename },
    {
      id: 'export',
      label: t('xr.bank.export'),
      onSelect: () => void navigate(`/banks/${bank.id}/export`),
    },
    { id: 'share', label: t('xr.bank.share'), onSelect: () => void navigate('/sharing') },
    {
      id: 'archive',
      label: t(bank.archived ? 'xr.bank.restore' : 'xr.bank.archive'),
      onSelect: props.onArchive,
    },
    { id: 'delete', label: t('xr.bank.delete'), danger: true, onSelect: props.onDelete },
  ];
  return (
    <Menu icon={Ellipsis} label={t('xr.bank.more')} closeLabel={t('xr.bank.close')} items={items} />
  );
}

const tabsFor = (t: T, c: BankCounts): { id: Tab; label: string; count?: number }[] => [
  { id: 'books' as const, label: t('xr.lib.books'), count: c.books },
  { id: 'questions' as const, label: t('xr.lib.questions'), count: c.ready },
  { id: 'classification' as const, label: t('xr.lib.classification') },
  { id: 'sharing' as const, label: t('xr.lib.sharing') },
  { id: 'activity' as const, label: t('xr.bank.tab.activity') },
];

function panelFor(tab: Tab, bank: BankResponse, sources: Sources, reload: () => void): ReactNode {
  if (tab === 'books') return <BankBooks books={sources} onChange={reload} />;
  if (tab === 'questions') return <QuestionTable initial={NO_FILTER} bankId={bank.id} />;
  if (tab === 'classification') return <BankClassification bankId={bank.id} />;
  if (tab === 'sharing') return <BankSharing bankId={bank.id} />;
  return <BankActivity bankId={bank.id} sources={sources} />;
}

/** Rename, archive and study: each saved by the server, the page following its answer. */
function useBankActions(bank: BankResponse, ready: number, onSaved: (b: BankResponse) => void) {
  const navigate = useNavigate();
  const rename = useAction(async (name: string) => onSaved(await updateBank(bank.id, { name })));
  const archive = useAction(async () => onSaved(await setBankArchived(bank.id, !bank.archived)));
  const study = useAction(async () => {
    const size = Math.min(ready, SESSION_MAX);
    const session = await startStudy({ bankIds: [bank.id] }, 'random', size);
    void navigate(`/study/sessions/${session.id}`);
  });
  return { rename, archive, study, error: rename.error ?? archive.error ?? study.error };
}

function HeaderActions(props: {
  bank: BankResponse;
  ready: number;
  act: ReturnType<typeof useBankActions>;
  onDialog(dialog: 'rename' | 'delete'): void;
}) {
  const { t } = useI18n();
  const { act } = props;
  return (
    <>
      <Overflow
        bank={props.bank}
        onRename={() => props.onDialog('rename')}
        onDelete={() => props.onDialog('delete')}
        onArchive={() => void act.archive.run()}
      />
      <Button
        variant="primary"
        icon={Play}
        disabled={props.ready === 0 || act.study.busy}
        onClick={() => void act.study.run()}
      >
        {t('xr.bank.study')}
      </Button>
    </>
  );
}

function BankPage(props: {
  bank: BankResponse;
  sources: Sources;
  reload(): void;
  onSaved(b: BankResponse): void;
}) {
  const { t } = useI18n();
  const { bank } = props;
  const c = countsOf(props.sources);
  const [tab, setTab] = useState<Tab>('books');
  const [dialog, setDialog] = useState<'rename' | 'delete' | null>(null);
  const close = () => setDialog(null);
  const act = useBankActions(bank, c.ready, props.onSaved);
  const actions = <HeaderActions bank={bank} ready={c.ready} act={act} onDialog={setDialog} />;
  return (
    <>
      <PageHeader
        title={bank.name}
        description={fill(t('xr.bank.meta'), { ...c })}
        actions={actions}
      />
      <Problem error={act.error} />
      <Tabs<Tab> label={bank.name} tabs={tabsFor(t, c)} current={tab} onChange={setTab}>
        {panelFor(tab, bank, props.sources, props.reload)}
      </Tabs>
      <RenameBank
        bank={bank}
        open={dialog === 'rename'}
        onClose={close}
        onRename={(name) => void act.rename.run(name)}
      />
      <DeleteBank bank={bank} open={dialog === 'delete'} onClose={close} />
    </>
  );
}

/** Bank detail (S-06): books, questions, classification, sharing and activity, all real. */
export function BankScreen() {
  const { t } = useI18n();
  const bankId = useParams()['bankId'] ?? '';
  const bank = useQuery(useCallback(() => fetchBank(bankId), [bankId])).state;
  const sources = useQuery(useCallback(() => fetchSources(bankId), [bankId]));
  const [saved, setSaved] = useState<BankResponse | null>(null);
  const fetched = bank.status === 'ready' ? bank.data : null;
  const shown = saved?.id === bankId ? saved : fetched;
  const failed =
    bank.status === 'error'
      ? bank.error
      : sources.state.status === 'error'
        ? sources.state.error
        : null;
  if (failed) return <Problem error={failed} />;
  if (!shown || sources.state.status !== 'ready')
    return <p className="x-hint">{t('common.loading')}</p>;
  return (
    <BankPage
      key={shown.id}
      bank={shown}
      sources={sources.state.data.sources}
      reload={sources.reload}
      onSaved={setSaved}
    />
  );
}
