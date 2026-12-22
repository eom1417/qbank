import { DetectionIssues } from './DetectionIssues.js';
import { useCallback } from 'react';
import { Link, useParams } from 'react-router';
import type { ImportResponse } from '../../../contracts/sources.js';
import {
  Alert,
  Badge,
  Card,
  Heading,
  MutedText,
  Row,
  Stack,
  Title,
} from '../../design-system/index.js';
import { useQuery } from '../../platform/api/use-query.js';
import { useI18n, type MessageKey } from '../../platform/i18n/i18n.js';
import { fetchImport, FINISHED_STAGES } from './api.js';
import { ImportBar } from './ImportBar.js';
import { ImportErrorNote, QueueNote, RetryImport } from './ImportProgress.js';
import { usePolledImport } from './use-polled-import.js';
import { ImportSteps } from './ImportSteps.js';
import { MediaCard } from './MediaCard.js';
import { AiUsed } from './AiUsed.js';
import { ImportOutcomeFacts } from './ImportOutcomeFacts.js';
import { PausedNote, PipelineUse } from './PipelineUse.js';

/** What the AI step did, in words the user can act on. */
function aiOutcomeKey(outcome: string | null): MessageKey | null {
  if (!outcome || outcome === 'not_used') return null;
  if (outcome === 'done') return 'import.ai.done';
  if (outcome === 'not_ready') return 'import.ai.notReady';
  return 'import.ai.stopped';
}

/** Why the AI step stopped is a readiness status (an expired key, no quota…). */
/** Why the AI stopped, when the fix is on the providers screen (sign in again, a limit, a model). */
const FIXED_IN_PROVIDERS = new Set([
  'invalid_key',
  'no_permission',
  'no_quota',
  'rate_limited',
  'model_missing',
  'not_ready',
]);

function AiOutcome({ outcome }: { outcome: string | null }) {
  const { t } = useI18n();
  const key = aiOutcomeKey(outcome);
  if (!key) return null;
  const why =
    key === 'import.ai.stopped' ? ` (${t(`ai.status.${outcome}` as 'ai.status.invalid_key')})` : '';
  return (
    <Alert tone="info">
      {`${t(key)}${why}`}
      {FIXED_IN_PROVIDERS.has(outcome ?? '') && (
        <>
          {' '}
          <Link to="/settings/providers">{t('import.ai.openProviders')}</Link>
        </>
      )}
    </Alert>
  );
}

function PageIssues({ job }: { job: ImportResponse }) {
  const { t } = useI18n();
  if (job.pages.length === 0) return <MutedText>{t('import.report.cleanPages')}</MutedText>;
  return (
    <ul className="qb-list">
      {/* A page can be reported more than once (one line per problem), so the line is the key. */}
      {job.pages.map((page, line) => (
        <li key={line} className="qb-list__item">
          {t('import.report.page')} {page.page}:{' '}
          {t(`import.page.${page.warning ?? page.status}` as 'import.page.ocr')}
        </li>
      ))}
    </ul>
  );
}

function Report({ initial }: { initial: ImportResponse }) {
  const { t } = useI18n();
  const [job, setJob, offline] = usePolledImport(initial);
  const running = !FINISHED_STAGES.has(job.stage);
  return (
    <Stack>
      <Link to={`/banks/${job.bankId}`}>{t('import.back')}</Link>
      <Heading>
        <bdi>{job.fileName}</bdi>
      </Heading>
      <Card>
        <Row>
          <Title>{t('import.report.title')}</Title>
          <Badge>{t(`import.stage.${job.stage}`)}</Badge>
        </Row>
        {/* A re-check reads no file (DEC-33): it has no pages to count. */}
        {job.pagesTotal > 0 && (
          <MutedText>
            {t('import.pagesRead')}: {job.pagesDone} / {job.pagesTotal}
          </MutedText>
        )}
        {running && <ImportBar job={job} offline={offline} />}
        <QueueNote job={job} />
        <ImportSteps steps={job.steps} />
        <DetectionIssues issues={job.detectionIssues} />
        <ImportOutcomeFacts outcome={job.outcome} />
        {/* A pipeline job never falls back to the rules: its stops are said by its error or pause. */}
        {job.ai?.mode !== 'pipeline' && <AiOutcome outcome={job.aiOutcome} />}
        <PausedNote job={job} />
        <AiUsed ai={job.ai} />
        <PipelineUse job={job} />
        <ImportErrorNote job={job} />
        <Title>{t('import.report.pages')}</Title>
        <PageIssues job={job} />
        <RetryImport job={job} onRetried={setJob} />
      </Card>
      {FINISHED_STAGES.has(job.stage) && <MediaCard importId={job.id} />}
    </Stack>
  );
}

/** One file's import result (UI-09, FR-04-011): what was read, what needs review, and why. */
export function ImportReportScreen() {
  const { t } = useI18n();
  const id = useParams()['id'] ?? '';
  const load = useCallback(() => fetchImport(id), [id]);
  const { state } = useQuery(load);
  if (state.status === 'loading') return <MutedText>{t('common.loading')}</MutedText>;
  if (state.status === 'error') return <Alert tone="error">{t(state.error)}</Alert>;
  return <Report key={state.data.id} initial={state.data} />;
}
