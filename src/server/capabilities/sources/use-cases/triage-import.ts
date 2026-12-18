import { TriageModels } from '../../../../contracts/sources.js';
import type { JobRow } from '../adapters/import-repository.js';
import type { SourcesDeps } from './deps.js';
import { enhanceOf } from './job-permits.js';
import { enrichQuestions } from './enrich-questions.js';
import { triageRows, type TriageSettings } from './triage-source.js';
import type { AiCapability } from '../../../../contracts/ai-capabilities.js';
import type { AiPermits, AiProvider } from '../../providers/index.js';
import { jobMay, jobPermits } from './job-permits.js';
import type { OnStep } from '../detection/contract.js';
import { stepRecorder } from './import-steps.js';
import { failureNote, remembering } from './run-memory.js';

/** The job's role models; a job from before M19 has none and uses its one model everywhere. */
const modelsOf = (job: JobRow): TriageModels => {
  const parsed = TriageModels.safeParse(job.ai_roles);
  return parsed.success ? parsed.data : {};
};

/** The features of the step after reading: the saved questions' text, answers and notes. */
const TRIAGE_FEATURES: AiCapability[] = [
  'organize',
  'spelling',
  'polish',
  'distractors',
  'verify',
  'findAnswer',
  'classify',
  'explain',
  'topicReview',
  'updates',
  'duplicates',
];

type Wrap = (provider: AiProvider, model: string) => AiProvider;

/**
 * Opens every model of the job's team on its instance, each with the run's memory and failure
 * note (`wrap`), or null when one cannot run.
 */
async function teamOf(
  deps: Pick<SourcesDeps, 'ai'>,
  ownerId: string,
  target: { instanceId: string; model: string | null; models: TriageModels; permits: AiPermits },
  wrap: Wrap,
): Promise<TriageSettings['team'] | null> {
  const open = async (model: string | undefined) => {
    const chosen = model ?? target.model;
    const where = { instanceId: target.instanceId, ...(chosen ? { model: chosen } : {}) };
    const provider = await deps.ai.openOwned(ownerId, where, target.permits);
    return provider ? wrap(provider, chosen ?? 'default') : null;
  };
  const { models } = target;
  const [first, second, judge, improver] = await Promise.all(
    [models.first, models.second, models.judge, models.improver].map(open),
  );
  if (!first || !second || !judge || !improver) return null;
  return { first, second, judge, improver };
}

/**
 * The import's last AI step (DEC-33, DEC-34, M41): the saved questions of the source are
 * organized where they need it, improved as the job asks, their answers verified, checked
 * again, and enriched; each improvement reports what it did on `onStep`. The same for a fresh
 * import and a re-check. Returns the AI outcome and, when it stopped, where and why.
 */
export async function triageImport(
  deps: SourcesDeps,
  job: JobRow,
  sourceId: string,
  onStep?: OnStep,
) {
  const owner = { ownerId: job.owner_id, now: deps.clock.now() };
  const failures = failureNote();
  const now = () => deps.clock.now();
  const wrap: Wrap = (provider, model) =>
    failures.noting(
      remembering(provider, { ownerId: job.owner_id, model, cache: deps.steps, now }),
      model,
    );
  const permits = jobPermits(job);
  // A2: nothing here runs unless the owner chose one of its features for this job.
  if (!job.ai_provider_id || !jobMay(permits, ...TRIAGE_FEATURES))
    return { aiOutcome: 'not_used', aiDetail: null };
  const where = { instanceId: job.ai_provider_id, model: job.ai_model, models: modelsOf(job) };
  const team = await teamOf(deps, job.owner_id, { ...where, permits }, wrap);
  if (!team) return { aiOutcome: 'not_ready', aiDetail: null };
  const enhance = enhanceOf(job);
  const settings = { team, enhance, ...(onStep ? { onStep } : {}) };
  const rows = await deps.questions.questionsOfSource(job.owner_id, sourceId);
  const report = await triageRows(deps, owner, rows, settings);
  const settled = await deps.questions.questionsOfSource(job.owner_id, sourceId);
  const enriched = await enrichQuestions(deps, owner, settled, {
    writer: team.judge,
    sorter: team.first,
    enhance,
    ...(onStep ? { onStep } : {}),
  });
  const aiOutcome = report.failure ?? enriched ?? 'done';
  return { aiOutcome, aiDetail: aiOutcome === 'done' ? null : failures.note() };
}

/**
 * A re-check job (DEC-33): the source's saved questions are triaged again with the job's AI,
 * without reading the file (its original may be gone). Returns the job's final values.
 */
export async function recheckOutcome(deps: SourcesDeps, job: JobRow) {
  await deps.imports.update(job.id, { stage: 'verifying', updated_at: deps.clock.now() });
  const onStep = stepRecorder(deps, job.id);
  // A re-check reads no file (its original may be gone): the capture help has nothing to help.
  await onStep({ step: 'assist', status: 'skipped', done: 0, total: 0, note: 'no file read' });
  const { aiOutcome, aiDetail } = await triageImport(deps, job, job.source_id, onStep);
  const rows = await deps.questions.questionsOfSource(job.owner_id, job.source_id);
  const review = rows.filter((row) => row.status === 'needs_review').length;
  const stage = review > 0 || aiOutcome !== 'done' ? 'needs_review' : 'completed';
  return {
    stage,
    questions_found: rows.length,
    questions_review: review,
    ai_outcome: aiOutcome,
    ai_detail: aiDetail,
  } as const;
}
