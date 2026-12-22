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
import { useFormat, useL, type L } from '../../l10n.js';
import { go } from '../../router.js';
import { useDb } from '../../sim/db.js';
import type { ImportJob } from '../../sim/data-imports.js';
import { jobView, retryJob, type JobView } from '../../sim/import-actions.js';
import { useJobClock } from '../../sim/use-jobs.js';
import { stageName } from './job-steps.js';

export function statusBadge(view: JobView, l: L) {
  const words = {
    running: l('Running', 'جارٍ'),
    waiting: l('Waiting', 'بالانتظار'),
    paused: l('Paused', 'متوقف مؤقتًا'),
    partial: l('Partly imported', 'استيراد جزئي'),
    failed: l('Failed', 'فشل'),
    done: l('Done', 'منجز'),
    cancelled: l('Cancelled', 'أُلغي'),
  };
  const tone =
    view.status === 'failed'
      ? 'danger'
      : view.status === 'partial' || view.status === 'paused'
        ? 'warning'
        : view.status === 'done'
          ? 'success'
          : 'accent';
  return <Badge tone={tone}>{words[view.status]}</Badge>;
}

/** Where the job is, in words and real numbers; no time estimates (none exist). */
export function progressOf(job: ImportJob, view: JobView, l: L) {
  if (view.status === 'waiting')
    return l(`Waiting · ${job.ahead} ahead`, `بالانتظار · ${job.ahead} قبله`);
  if (view.status === 'paused')
    return l(
      "Paused until 14:00 by your AI provider's limit",
      'متوقف حتى 14:00 بسبب حد مزوّد الذكاء الاصطناعي',
    );
  if (view.status === 'failed') return l('Stopped while reading', 'توقف أثناء القراءة');
  if (view.status !== 'running')
    return l(
      `${view.found} found · ${view.found - view.held} ready · ${view.held} held`,
      `${view.found} وُجد · ${view.found - view.held} جاهز · ${view.held} معلق`,
    );
  return <Running job={job} view={view} />;
}

/** A running step in words with its bar: real page counts, or no number when none is known. */
function Running({ job, view }: { job: ImportJob; view: JobView }) {
  const l = useL();
  const reading = view.stage === 'read';
  const page = l(
    `Reading · page ${view.pagesDone} of ${job.pagesTotal}`,
    `قراءة · صفحة ${view.pagesDone} من ${job.pagesTotal}`,
  );
  const label = reading || !view.stage ? page : stageName(view.stage, l);
  return (
    <span className="x-screen-progress">
      <span className="x-tnum">{label}</span>
      {reading ? (
        <ProgressBar value={view.pagesDone} max={job.pagesTotal} running={true} label={label} />
      ) : (
        <ProgressUnknown label={label} />
      )}
    </span>
  );
}

function columns(l: L, now: number, date: (ms: number) => string): Column<ImportJob>[] {
  const action = (j: ImportJob) => {
    if (jobView(j, now).status === 'failed')
      return (
        <Button size="compact" onClick={() => retryJob(j.id)}>
          {l('Retry', 'أعد المحاولة')}
        </Button>
      );
    return (
      <Button size="compact" variant="quiet" onClick={() => go(`#/imports/job?id=${j.id}`)}>
        {l('Open', 'افتح')}
      </Button>
    );
  };
  return [
    {
      key: 'file',
      label: l('File', 'الملف'),
      render: (j) => (
        <a href={`#/imports/job?id=${j.id}`}>
          <bdi>{j.file}</bdi>
        </a>
      ),
    },
    { key: 'status', label: l('Status', 'الحالة'), render: (j) => statusBadge(jobView(j, now), l) },
    {
      key: 'where',
      label: l('Progress', 'التقدم'),
      render: (j) => progressOf(j, jobView(j, now), l),
    },
    {
      key: 'started',
      label: l('Started', 'البدء'),
      secondary: true,
      render: (j) => date(j.startedAt),
    },
    { key: 'act', label: <span className="x-sr">{l('Actions', 'إجراءات')}</span>, render: action },
  ];
}

/** Every job with live state; the user can leave the page at any time. */
export function ImportQueue() {
  const l = useL();
  const f = useFormat();
  const now = useJobClock();
  const jobs = useDb().jobs;
  if (jobs.length === 0)
    return <EmptyState icon={FileUp} title={l('No imports yet', 'لا استيرادات بعد')} />;
  return (
    <DataTable
      caption={l('Imports', 'الاستيرادات')}
      columns={columns(l, now, f.date)}
      rows={jobs}
      rowKey={(j) => j.id}
    />
  );
}
