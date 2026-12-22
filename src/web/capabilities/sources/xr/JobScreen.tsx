import { useCallback, useEffect } from 'react';
import { useParams } from 'react-router';
import type { ImportResponse } from '../../../../contracts/sources.js';
import { EmptyState } from '../../../design-system/components/xr/core/Data.js';
import { Callout, ProgressUnknown } from '../../../design-system/components/xr/core/Feedback.js';
import { CircleX, FileUp, WifiOff } from '../../../design-system/components/xr/core/icons.js';
import { Steps } from '../../../design-system/components/xr/core/Steps.js';
import { PageHeader, PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useDates } from '../../../platform/i18n/dates.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { fetchImport, fetchSources, queueMessage } from '../api.js';
import { usePolledImport } from '../use-polled-import.js';
import { JobActions } from './JobActions.js';
import { JobAi, JobPictures } from './JobAi.js';
import { DetectionIssues, JobFacts } from './JobFacts.js';
import { JobSummary } from './JobSummary.js';
import { JobProgress, StatusBadge } from './ImportQueue.js';
import { stepList } from './job-steps.js';
import { isFinished } from './job-view.js';

type T = (key: MessageKey) => string;
type Source = Awaited<ReturnType<typeof fetchSources>>['sources'][number];

/** How long the original stays (DEC-13, BE-21): its real date, or that it is gone. */
function retentionLine(
  job: ImportResponse,
  source: Source | undefined,
  t: T,
  day: (iso: string) => string,
) {
  if (!isFinished(job) || !source?.originalExpiresAt) return t('xr.imp.job.keep');
  return fill(t('xr.imp.job.until'), { date: day(source.originalExpiresAt) });
}

/** The job's source, read again once the import ends (its retention date starts then). */
function useSource(job: ImportResponse) {
  const finished = isFinished(job);
  const load = useCallback(() => fetchSources(job.bankId), [job.bankId]);
  const { state, reload } = useQuery(load);
  useEffect(() => {
    if (finished) reload();
  }, [finished, reload]);
  if (state.status !== 'ready') return undefined;
  return state.data.sources.find((s) => s.id === job.sourceId);
}

/** Why the import stopped: the server's own reason when this client knows it. */
function FailureNote({ job }: { job: ImportResponse }) {
  const { t } = useI18n();
  if (job.stage !== 'failed' && job.stage !== 'partial_failure') return null;
  const key = `import.error.${job.errorCode ?? ''}` as MessageKey;
  const why = job.errorCode ? (t(key) as string | undefined) : undefined;
  const lead = job.stage === 'failed' ? t('xr.imp.job.failed') : t('xr.imp.job.partial');
  return (
    <Callout icon={CircleX} tone="warning">
      {why ? `${why} ${lead}` : lead}
    </Callout>
  );
}

/** A waiting file's place in the server's queue, in the language's plural form (M31, B2). */
function QueuePlace({ job }: { job: ImportResponse }) {
  const { t, locale } = useI18n();
  const place = job.stage === 'queued' ? queueMessage(locale, job.queuePosition) : null;
  if (!place) return null;
  return <p className="x-hint">{fill(t(place.key), { n: place.n })}</p>;
}

function Job({ initial }: { initial: ImportResponse }) {
  const { t } = useI18n();
  const { day } = useDates();
  const [job, setJob, offline] = usePolledImport(initial);
  const source = useSource(job);
  const gone = isFinished(job) && source?.hasOriginal === false;
  const retention = gone ? t('xr.imp.job.gone') : retentionLine(job, source, t, day);
  const year = source?.editionYear;
  return (
    <>
      <PageHeader
        title={job.fileName}
        description={year ? `${year} · ${retention}` : retention}
        actions={<StatusBadge job={job} />}
      />
      <FailureNote job={job} />
      {offline && <Callout icon={WifiOff}>{t('xr.imp.job.offline')}</Callout>}
      <div className="x-split x-split--detail">
        <PageSection title={t('xr.imp.job.stages')}>
          <Steps label={t('xr.imp.job.stages.label')} steps={stepList(job, t)} />
          <p className="x-hint">
            <JobProgress job={job} />
          </p>
          <QueuePlace job={job} />
          <JobActions job={job} onChange={setJob} />
        </PageSection>
        {isFinished(job) && <JobSummary job={job} />}
      </div>
      <JobFacts job={job} />
      <DetectionIssues job={job} />
      <JobAi job={job} />
      {isFinished(job) && <JobPictures job={job} />}
    </>
  );
}

/** Import job (S-16): the server's stages with real counts, followed until it ends. */
export function JobScreen() {
  const { t } = useI18n();
  const id = useParams().id ?? '';
  const load = useCallback(() => fetchImport(id), [id]);
  const { state } = useQuery(load);
  if (state.status === 'loading') return <ProgressUnknown label={t('xr.imp.loading')} />;
  if (state.status === 'error') return <EmptyState icon={FileUp} title={t(state.error)} />;
  return <Job key={state.data.id} initial={state.data} />;
}
