import { runStep } from '../detection/progress.js';
import type { OnStep, StepReport } from '../detection/contract.js';
import type { ImportStage } from '../../../platform/db/schema.js';
import type { JobRow, PageRow, SourceRow } from '../adapters/import-repository.js';
import type { PageText } from '../domain/page.js';
import { screenQuestions, type PageReading } from '../domain/screening.js';
import type { SourcesDeps } from './deps.js';
import { applyAnswerFile } from './apply-answer-file.js';
import { cropMedia, storeMedia, withPictureMarks } from './keep-media.js';
import { readSource } from './read-source.js';
import { recheckOutcome, triageImport } from './triage-import.js';
import { verifyWithAi } from './verify-with-ai.js';
import {
  CURRICULUM_VERSION,
  openLessons,
  rulesOnly,
  type PipelineReading,
} from './read-with-pipeline.js';
import { aiFailed, readKeeping } from './pipeline-stops.js';
import { keepBlocks, tierOf } from './pipeline-report.js';
import { stepRecorder } from './import-steps.js';
import { jobMay, jobPermits } from './job-permits.js';
import { revokedKey } from '../adapters/measurements.js';
import type { DocumentMap } from '../../../../contracts/document-map.js';
import { mapFirst } from './map-first.js';
import { heartbeat, readPages } from './read-pages.js';

function finalStage(pages: readonly PageRow[], review: number, aiOutcome: string): ImportStage {
  const read = pages.filter((page) => page.status !== 'failed');
  if (read.length === 0) return 'failed';
  if (read.length < pages.length) return 'partial_failure';
  return review > 0 || !['not_used', 'done'].includes(aiOutcome) ? 'needs_review' : 'completed';
}

const setStage = (deps: SourcesDeps, job: JobRow, stage: ImportStage) =>
  deps.imports.update(job.id, { stage, ...heartbeat(deps) });

const contentOf = (pages: readonly PageRow[], statuses: readonly string[]) =>
  pages.filter((page) => statuses.includes(page.status)).map((page) => page.content as PageText);

/** The questions and pictures of the pages read, by the detection's rules. */
async function readQuestions(file: string, rows: PageRow[]) {
  const pages = contentOf(rows, ['done']);
  return { ...(await readSource(file, pages)), pages };
}

/**
 * Stages 2–4: extract, screen (then the user's AI), save without duplicates (the original as
 * version 1), then the AI triage settles answers on the saved questions (DEC-33).
 */
async function extractAndSave(deps: SourcesDeps, job: JobRow, source: SourceRow, file: string) {
  await setStage(deps, job, 'extracting');
  const pages = await deps.imports.pages(job.id);
  const read = await readQuestions(file, pages);
  const { questions: extracted, media } = read;
  const { cropped, reasons } = await cropMedia(file, read.pages, media);
  await setStage(deps, job, 'verifying');
  const readings = new Map<number, PageReading>(
    pages.map((page) => [
      page.page_no,
      { reading: page.reading, unreadable: page.status === 'unreadable' },
    ]),
  );
  const screened = screenQuestions(extracted, readings, reasons);
  const verified = await verifyWithAi(deps, job, file, screened);
  const place = { ownerId: job.owner_id, bankId: source.bank_id, sourceId: source.id };
  const marked = withPictureMarks(verified.questions, cropped);
  await deps.questions.saveImported(place, marked, deps.clock.now());
  // Before the AI's step: it must know which questions need a picture it is not shown (A1).
  await storeMedia(deps, place, cropped, extracted);
  const triaged =
    job.ai_provider_id && verified.aiOutcome === 'done'
      ? await triageImport(deps, job, source.id)
      : null;
  await setStage(deps, job, 'matching');
  return {
    pages,
    questions: verified.questions,
    aiOutcome: triaged?.aiOutcome ?? verified.aiOutcome,
  };
}

/**
 * Why a finished question import has nothing to study: the file could not be read, or it was
 * read and no question came out of it (notes, or a scan too poor). Never a quiet success (M26).
 */
function errorOf(stage: ImportStage, questions: number) {
  if (stage === 'failed') return 'unreadable_file';
  return questions === 0 ? 'no_questions' : null;
}

/** The job's final counts and stage from its saved questions (FR-04-011). */
async function countsOf(deps: SourcesDeps, job: JobRow, pages: PageRow[], found: number) {
  const saved = await deps.questions.questionsOfSource(job.owner_id, job.source_id);
  const review = saved.filter((row) => row.status === 'needs_review').length;
  return { review, stage: (aiOutcome: string) => finalStage(pages, review, aiOutcome), found };
}

/** The map made first (none for an answer file or a legacy read) and its step's report. */
type Mapped = { map: DocumentMap | null; steps: StepReport[] };

/** Whole-page AI reading (M33) is the detection with the AI on its doubts since M39. */
const detectedBy = (job: JobRow) =>
  job.ai_mode === 'pipeline' || (job.ai_mode === 'read' && !!job.ai_provider_id);

/** Stages 2–4 for a question source: the job's final counts and stage. */
async function questionsOutcome(
  deps: SourcesDeps,
  job: JobRow,
  source: SourceRow,
  { file, mapped }: { file: string; mapped: Mapped },
) {
  if (detectedBy(job)) return pipelineOutcome(deps, job, source, { file, mapped });
  const { pages, questions, aiOutcome } = await extractAndSave(deps, job, source, file);
  const counts = await countsOf(deps, job, pages, questions.length);
  const stage = counts.stage(aiOutcome);
  return {
    stage,
    questions_found: questions.length,
    questions_review: counts.review,
    ai_outcome: aiOutcome,
    error_code: errorOf(stage, questions.length),
  };
}

/**
 * "Read the book again" (M50, DEC-54 §12): on the pages where the reading found questions, what it
 * did not find again is settled: held fragments set aside, ready questions kept. A reading that
 * found nothing changes nothing.
 */
async function settleIfReread(
  deps: SourcesDeps,
  job: JobRow,
  place: { ownerId: string; bankId: string; sourceId: string },
  read: { written: string[]; questions: readonly { page: number }[] },
) {
  if (!job.reread || read.written.length === 0) return;
  const pages = [...new Set(read.questions.map((question) => question.page))];
  await deps.questions.setAsideUnread(place, { found: read.written, pages }, deps.clock.now());
}

/** The pipeline's questions saved with their placed pictures, cases and tags; then M19 triage. */
async function savePipeline(
  deps: SourcesDeps,
  job: JobRow,
  source: SourceRow,
  context: { file: string; rows: PageRow[]; read: PipelineReading; onStep: OnStep },
) {
  const pages = contentOf(context.rows, ['done', 'unreadable']);
  const { cropped, reasons } = await cropMedia(context.file, pages, context.read.media);
  const questions = withPictureMarks(
    context.read.questions.map((question, index) => ({
      ...question,
      reasons: [...question.reasons, ...(reasons.get(index) ?? [])],
    })),
    cropped,
  );
  await setStage(deps, job, 'verifying');
  const place = { ownerId: job.owner_id, bankId: source.bank_id, sourceId: source.id };
  const written = await deps.questions.saveImported(place, questions, deps.clock.now());
  await settleIfReread(deps, job, place, { written, questions });
  await deps.questions.saveImportExtras(place, questions, context.read.extras);
  await storeMedia(deps, place, cropped, questions);
  const triaged = job.ai_provider_id
    ? await triageImport(deps, job, source.id, context.onStep)
    : { aiOutcome: 'not_used', aiDetail: null };
  await setStage(deps, job, 'matching');
  return { questions, aiOutcome: triaged.aiOutcome, aiDetail: triaged.aiDetail };
}

/** The capture choice of the job (M39, Q135): on unless the upload turned it off. */

/** The job's selected provider, or rule-only lessons when no AI was requested. */
/** The AI features of reading the file (A2): the lessons' only reasons to open the AI. */
const READING_FEATURES = ['map', 'detect', 'ocr', 'marks', 'recover'] as const;

async function lessonsForJob(deps: SourcesDeps, job: JobRow) {
  const owner = {
    ownerId: job.owner_id,
    instanceId: job.ai_provider_id ?? '',
    model: job.ai_model,
  };
  const revoked = await deps.measurements.revoked();
  const rest = {
    cache: deps.steps,
    now: () => deps.clock.now(),
    startTier: tierOf(job) ?? 'light',
    approved: (lesson: string, model: string) => !revoked.has(revokedKey(lesson, model)),
  };
  // No AI feature of the reading chosen: the same detection with no model (M39, A2). An AI
  // chosen but gone fails (Z4).
  const permits = jobPermits(job);
  return jobMay(permits, ...READING_FEATURES)
    ? openLessons(deps.ai, { ...owner, permits }, rest)
    : rulesOnly(job.owner_id, rest);
}

/** A file with unowned source defects cannot quietly finish as complete; a note is no defect. */
function detectionStage(stage: ImportStage, issues: PipelineReading['issues']): ImportStage {
  return stage === 'completed' && issues?.some((issue) => !issue.harmless) ? 'needs_review' : stage;
}

/** The pages' kept readings, so a retry reads no page twice (Q16). */
const readingsOf = (rows: readonly PageRow[]) =>
  new Map(
    rows.map((row) => [
      row.page_no,
      { reading: row.reading, unreadable: row.status === 'unreadable' },
    ]),
  );

/** What the reading of a job may ask its AI (A2), how it maps the file (B), and its card. */
function readingChoices(deps: SourcesDeps, job: JobRow, rows: PageRow[], mapped: Mapped) {
  const permits = jobPermits(job);
  const assistUses = { detect: jobMay(permits, 'detect'), ocr: jobMay(permits, 'ocr') };
  return {
    onStep: stepRecorder(deps, job.id, mapped.steps),
    captureAi: assistUses.detect || assistUses.ocr,
    assistUses,
    answerAi: jobMay(permits, 'marks'),
    recoverAi: jobMay(permits, 'recover'),
    map: mapped.map,
    sourcePages: contentOf(rows, ['done', 'unreadable']),
  };
}

/** M34: a question source read by the pipeline with the user's AI (Z4, Q16). */
async function pipelineOutcome(
  deps: SourcesDeps,
  job: JobRow,
  source: SourceRow,
  { file, mapped }: { file: string; mapped: Mapped },
) {
  await setStage(deps, job, 'extracting');
  const lessons = await lessonsForJob(deps, job);
  if (!lessons) return aiFailed('ai_not_ready', 'not_ready');
  const rows = await deps.imports.pages(job.id);
  const readings = readingsOf(rows);
  const pages = { from: source.page_from, to: source.page_to };
  const steps = readingChoices(deps, job, rows, mapped);
  const reading = await readKeeping(deps, job, lessons, { file, pages, readings, ...steps });
  if (reading === null) return null;
  if ('failed' in reading) return reading.failed;
  const { read, usage, stoppedBy, detail } = reading;
  const { saved, facts } = await runStep(
    steps.onStep,
    'save',
    async () => {
      const saved = await savePipeline(deps, job, source, {
        file,
        rows,
        read,
        onStep: steps.onStep,
      });
      return { saved, facts: await keepBlocks(deps, job, read) };
    },
    (result) => `${result.saved.questions.length}`,
  );
  const counts = await countsOf(deps, job, rows, saved.questions.length);
  const aiOutcome = stoppedBy ?? saved.aiOutcome;
  const stage = detectionStage(counts.stage(aiOutcome), read.issues);
  return {
    stage,
    questions_found: counts.found,
    questions_review: counts.review,
    ai_outcome: aiOutcome,
    error_code: stoppedBy ? 'ai_stopped' : errorOf(stage, counts.found),
    ai_detail: detail ?? saved.aiDetail,
    ai_usage: usage,
    curriculum_version: CURRICULUM_VERSION,
    pipeline_facts: facts,
  };
}

/** Stage 2 for an answer-key file: how many questions it answered, and how many disagree. */
async function answerFileOutcome(deps: SourcesDeps, job: JobRow, source: SourceRow) {
  await setStage(deps, job, 'matching');
  const pages = (await deps.imports.pages(job.id))
    .filter((page) => page.status === 'done')
    .map((page) => page.content as PageText);
  const { matched, conflicts } = await applyAnswerFile(deps, job, source, pages);
  const stage: ImportStage =
    matched === 0 ? 'failed' : conflicts > 0 ? 'needs_review' : 'completed';
  return {
    stage,
    questions_found: matched,
    questions_review: conflicts,
    ai_outcome: 'not_used',
    error_code: matched === 0 ? 'no_key_entries' : null,
  };
}

/**
 * When the original is erased on its own (DEC-13, assumed: a short, stated period). A partly
 * read file keeps it until the user decides (DEC-14); the user may delete it any time.
 */
function expiryOf(deps: SourcesDeps, stage: ImportStage): Date | null {
  if (stage === 'partial_failure') return null;
  return new Date(deps.clock.now().getTime() + deps.originalRetentionMs);
}

type Finish = (changes: Parameters<SourcesDeps['imports']['update']>[1]) => Promise<unknown>;

/** A re-check needs no file: only the saved questions are triaged again. */
async function recheck(deps: SourcesDeps, job: JobRow, finish: Finish) {
  try {
    await finish(await recheckOutcome(deps, job));
  } catch (error) {
    deps.log.error({ jobId: job.id, err: error }, 'recheck failed');
    await finish({ stage: 'failed', error_code: 'internal' });
  }
}

/** A book read by the detection is mapped first (DEC-54); an answer file or legacy read is not. */
async function mappedFirst(deps: SourcesDeps, job: JobRow, source: SourceRow, file: string) {
  if (source.answers_for_source_id || !detectedBy(job))
    return { job, map: null, textLayer: null, steps: [] };
  const lessons = jobMay(jobPermits(job), 'map') ? await lessonsForJob(deps, job) : null;
  return mapFirst(deps, job, source, file, lessons);
}

/** Runs (or resumes) one import job to its end; failures are recorded on the job, never thrown. */
export async function runImport(deps: SourcesDeps, job: JobRow): Promise<void> {
  const source = await deps.imports.findSource(job.owner_id, job.source_id);
  const finish = (changes: Parameters<SourcesDeps['imports']['update']>[1]) =>
    deps.imports.update(job.id, {
      ...changes,
      locked_until: null,
      finished_at: deps.clock.now(),
      updated_at: deps.clock.now(),
    });
  if (source && job.ai_mode === 'recheck') return recheck(deps, job, finish);
  if (!source?.blob_key)
    return void (await finish({ stage: 'failed', error_code: 'source_missing' }));
  const file = deps.blobs.pathOf(source.blob_key);
  try {
    await setStage(deps, job, 'reading');
    const mapped = await mappedFirst(deps, job, source, file);
    const current = mapped.job;
    await readPages(deps, current, source, { file, surveyed: mapped.textLayer });
    const outcome = source.answers_for_source_id
      ? await answerFileOutcome(deps, current, source)
      : await questionsOutcome(deps, current, source, { file, mapped });
    // A paused pipeline job keeps its stage and lease until its subscription renews (Q16).
    if (outcome === null) return;
    await finish(outcome);
    await deps.imports.setOriginalExpiry(source.id, expiryOf(deps, outcome.stage));
  } catch (error) {
    deps.log.error({ jobId: job.id, err: error }, 'import failed');
    await finish({ stage: 'failed', error_code: 'internal' });
  }
}
