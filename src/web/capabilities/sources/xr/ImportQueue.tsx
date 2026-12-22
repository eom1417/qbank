import { useNavigate } from 'react-router';
import type { ImportResponse } from '../../../../contracts/sources.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import {
  DataTable,
  EmptyState,
  type Column,
} from '../../../design-system/components/xr/core/Data.js';
import {
  Badge,
  ProgressBar,
  ProgressUnknown,
} from '../../../design-system/components/xr/core/Feedback.js';
import { FileUp } from '../../../design-system/components/xr/core/icons.js';
import { useDates } from '../../../platform/i18n/dates.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { retryImport } from '../api.js';
import { importShare } from '../import-progress.js';
import { stepName } from './job-steps.js';
import { canRetry, jobCounts, jobStatus, type JobStatus } from './job-view.js';
import type { ImportList } from './use-import-list.js';

type T = (key: MessageKey) => string;

const TONE: Record<JobStatus, 'danger' | 'warning' | 'success' | 'accent'> = {
  running: 'accent',
  waiting: 'accent',
  paused: 'warning',
  partial: 'warning',
  failed: 'danger',
  done: 'success',
  cancelled: 'accent',
};

export function StatusBadge({ job }: { job: ImportResponse }) {
  const { t } = useI18n();
  const status = jobStatus(job);
  return <Badge tone={TONE[status]}>{t(`xr.imp.status.${status}`)}</Badge>;
}

/** A running import's bar: real pages or step counts, or no number when none is known. */
function Running({ job }: { job: ImportResponse }) {
  const { t } = useI18n();
  const share = importShare(job);
  const running = job.steps.find((s) => s.status === 'running');
  const counted =
    share.of === 'pages'
      ? fill(t('xr.imp.q.reading'), { done: share.done, total: share.total })
      : share.of &&
        fill(t('xr.imp.q.step'), {
          step: stepName(share.of, t),
          done: share.done,
          total: share.total,
        });
  const label = counted || (running ? stepName(running.step, t) : t('xr.imp.q.working'));
  return (
    <span className="x-screen-progress">
      <span className="x-tnum">{label}</span>
      {share.percent === null ? (
        <ProgressUnknown label={label} />
      ) : (
        <ProgressBar value={share.done} max={share.total} running={true} label={label} />
      )}
    </span>
  );
}

/** Before its last page was read, or later: the reason itself is in its report. */
const failedKey = (job: ImportResponse): MessageKey =>
  job.pagesDone < job.pagesTotal ? 'xr.imp.q.stoppedReading' : 'xr.imp.q.failed';

/** Where the job is, in words and real numbers; no time estimates (none exist). */
export function JobProgress({ job }: { job: ImportResponse }) {
  const { t } = useI18n();
  const { clock } = useDates();
  const status = jobStatus(job);
  if (status === 'running') return <Running job={job} />;
  if (status === 'waiting')
    return <>{fill(t('xr.imp.q.waiting'), { n: job.queuePosition ?? 0 })}</>;
  if (status === 'paused') {
    const until = clock(job.ai?.resumesAt ?? job.createdAt);
    return <>{fill(t('xr.imp.q.paused'), { time: until })}</>;
  }
  if (status === 'failed') return <>{t(failedKey(job))}</>;
  if (status === 'cancelled') return <>{t('xr.imp.q.cancelled')}</>;
  return <>{fill(t('xr.imp.q.counts'), jobCounts(job))}</>;
}

function Action({ job, onRetried }: { job: ImportResponse; onRetried(): void }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  if (jobStatus(job) === 'failed' && canRetry(job))
    return (
      <Button
        size="compact"
        onClick={() => void retryImport(job.id, {}).then(onRetried, onRetried)}
      >
        {t('xr.imp.retry')}
      </Button>
    );
  return (
    <Button size="compact" variant="quiet" onClick={() => void navigate(`/imports/${job.id}`)}>
      {t('xr.imp.open')}
    </Button>
  );
}

function columns(t: T, day: (iso: string) => string, reload: () => void): Column<ImportResponse>[] {
  return [
    {
      key: 'file',
      label: t('xr.imp.col.file'),
      render: (j) => (
        <a href={`/imports/${j.id}`}>
          <bdi>{j.fileName}</bdi>
        </a>
      ),
    },
    { key: 'status', label: t('xr.imp.col.status'), render: (j) => <StatusBadge job={j} /> },
    { key: 'where', label: t('xr.imp.col.progress'), render: (j) => <JobProgress job={j} /> },
    {
      key: 'started',
      label: t('xr.imp.col.started'),
      secondary: true,
      render: (j) => day(j.createdAt),
    },
    {
      key: 'act',
      label: <span className="x-sr">{t('xr.imp.col.actions')}</span>,
      render: (j) => <Action job={j} onRetried={reload} />,
    },
  ];
}

/** Every job with live state from the server; the user can leave the page at any time. */
export function ImportQueue({ list }: { list: ImportList }) {
  const { t } = useI18n();
  const { day } = useDates();
  if (list.jobs === null) return <ProgressUnknown label={t('xr.imp.loading')} />;
  if (list.jobs.length === 0) return <EmptyState icon={FileUp} title={t('xr.imp.none')} />;
  return (
    <DataTable
      caption={t('xr.imp.table')}
      columns={columns(t, day, list.reload)}
      rows={list.jobs}
      rowKey={(j) => j.id}
    />
  );
}
