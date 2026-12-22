import type {
  QueueItem,
  QueueResponse,
  ServerStatusResponse,
} from '../../../../contracts/operator.js';
import {
  DataTable,
  EmptyState,
  Stat,
  Stats,
  type Column,
} from '../../../design-system/components/xr/core/Data.js';
import {
  Badge,
  Callout,
  ProgressBar,
  ProgressUnknown,
} from '../../../design-system/components/xr/core/Feedback.js';
import {
  FileUp,
  TriangleExclamationPoint,
} from '../../../design-system/components/xr/core/icons.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { fetchQueue, fetchStatus } from '../api.js';
import { useDates } from '../../../platform/i18n/dates.js';
import { backupHealth, queueOrder } from '../view.js';
import { Loaded } from './Loaded.js';

/** Real page counts while a file is read; no number at all while it is not known yet. */
function Pages({ item }: { item: QueueItem }) {
  const { t } = useI18n();
  const label = fill(t('operator.queue.pages'), { done: item.pagesDone, total: item.pagesTotal });
  const known = item.pagesTotal > 0;
  return (
    <span className="x-screen-progress">
      {known && <span className="x-tnum">{label}</span>}
      {known ? (
        <ProgressBar value={item.pagesDone} max={item.pagesTotal} running={true} label={label} />
      ) : (
        <ProgressUnknown label={t(`operator.queue.${item.state}`)} />
      )}
    </span>
  );
}

function QueueTable({ data }: { data: QueueResponse }) {
  const { t } = useI18n();
  const when = useDates().moment;
  const columns: Column<QueueItem>[] = [
    { key: 'who', label: t('xr.op.account'), render: (j) => <bdi>{j.accountEmail}</bdi> },
    {
      key: 'state',
      label: t('xr.op.state'),
      render: (j) => (
        <Badge tone={j.state === 'running' ? 'accent' : 'neutral'}>
          {t(`operator.queue.${j.state}`)}
        </Badge>
      ),
    },
    { key: 'where', label: t('xr.op.progress'), render: (j) => <Pages item={j} /> },
    { key: 'since', label: t('xr.op.started'), secondary: true, render: (j) => when(j.since) },
  ];
  return (
    <>
      <p className="x-hint">{fill(t('operator.queue.workers'), { n: data.workers })}</p>
      {data.items.length === 0 ? (
        <EmptyState icon={FileUp} title={t('xr.op.noImports')} />
      ) : (
        <DataTable
          caption={t('xr.op.imports')}
          columns={columns}
          rows={queueOrder(data.items)}
          rowKey={(j) => j.jobId}
        />
      )}
    </>
  );
}

/** Imports across all accounts: who and how big, never the file or its questions. */
export function QueuePanel() {
  const { state } = useQuery(fetchQueue);
  return <Loaded state={state}>{(data) => <QueueTable data={data} />}</Loaded>;
}

type Backup = ServerStatusResponse['backup'];

/** The last backup's time and result; a warning when it failed, is late, or never ran. */
function BackupStat({ backup }: { backup: Backup }) {
  const { t } = useI18n();
  const when = useDates().moment;
  if (!backup) return <Stat label={t('xr.op.backup')} value="-" />;
  const ok = backup.ok;
  const value = (
    <Badge tone={ok ? 'success' : 'danger'}>
      {t(ok ? 'operator.backup.ok' : 'operator.backup.failedBadge')}
    </Badge>
  );
  return (
    <Stat
      label={t('xr.op.backup')}
      value={value}
      detail={`${when(backup.at)} · ${fill(t('operator.backup.kept'), { n: backup.kept })}`}
    />
  );
}

function BackupWarning({ backup }: { backup: Backup }) {
  const { t } = useI18n();
  const health = backupHealth(backup, new Date());
  if (health === 'ok') return null;
  const key = health === 'none' ? 'operator.backup.none' : (`operator.backup.${health}` as const);
  return (
    <Callout icon={TriangleExclamationPoint} tone="warning">
      {t(key)}
    </Callout>
  );
}

/**
 * The service's health. Every operator answer passed the operator check, which reads the
 * account from the database, so an answer means the application and the database both work.
 */
export function StatusPanel() {
  const { t } = useI18n();
  const status = useQuery(fetchStatus);
  const queue = useQuery(fetchQueue);
  const up = <Badge tone="success">{t('xr.op.working')}</Badge>;
  const running =
    queue.state.status === 'ready'
      ? queue.state.data.items.filter((j) => j.state === 'running').length
      : '-';
  return (
    <Loaded state={status.state}>
      {({ backup }) => (
        <>
          <BackupWarning backup={backup} />
          <Stats label={t('xr.op.status')}>
            <Stat label={t('xr.op.application')} value={up} />
            <Stat label={t('xr.op.database')} value={up} />
            <Stat label={t('xr.op.importing')} value={running} />
            <BackupStat backup={backup} />
          </Stats>
        </>
      )}
    </Loaded>
  );
}
