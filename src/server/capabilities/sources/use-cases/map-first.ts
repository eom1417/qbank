import type { DocumentMap } from '../../../../contracts/document-map.js';
import type { JobRow, SourceRow } from '../adapters/import-repository.js';
import { readScan } from '../adapters/readers.js';
import { surveyFile } from '../adapters/survey.js';
import type { OnStep, StepReport } from '../detection/contract.js';
import { runStep } from '../detection/progress.js';
import type { Survey } from '../domain/document-map/local-map.js';
import type { PageText } from '../domain/page.js';
import type { SourcesDeps } from './deps.js';
import { stepRecorder } from './import-steps.js';
import { enhanceOf } from './job-permits.js';
import { mapDocument } from './map-document.js';
import { sumUsage } from './lesson-usage.js';
import type { LessonDeps } from './run-lesson.js';

// DEC-54 §3: the first step of a book's import. The survey (one text-layer read and where the
// pictures are) and the map made from it, before any page is read in detail. Pages the map read
// by OCR are kept as their readings, so the reading stage never reads them twice.

/** OCR with fewer words than this is no reading: the reading stage reports the page instead. */
const MIN_KEPT_WORDS = 3;

export interface MappedFile {
  map: DocumentMap;
  /** The text layer the survey read, for the reading stage (never read again). */
  textLayer: PageText[];
  /** The job with what asking the AI for the map used (none for a local map). */
  job: JobRow;
  /** The map's step as the import card shows it: the reading's steps follow it. */
  steps: StepReport[];
}

/** The survey with the scanned pages a previous run already read by OCR (a retry reads no page twice). */
async function surveyed(deps: SourcesDeps, job: JobRow, source: SourceRow, file: string) {
  const survey = await surveyFile(file, { from: source.page_from, to: source.page_to });
  const kept = (await deps.imports.pages(job.id))
    .filter((row) => row.status === 'done' && row.reading === 'ocr')
    .map((row) => row.content as PageText)
    .filter((page) => survey.scanned.has(page.page));
  const byPage = new Map(kept.map((page) => [page.page, page]));
  const pages = survey.pages.map((page) => byPage.get(page.page) ?? page);
  return { ...survey, pages, sampled: new Set(byPage.keys()) } satisfies Survey;
}

/** The map's OCR readings saved as the pages' checkpoints. */
async function keepRead(deps: SourcesDeps, job: JobRow, read: readonly PageText[]) {
  for (const page of read.filter((one) => one.words.length >= MIN_KEPT_WORDS))
    await deps.imports.savePage({
      job_id: job.id,
      page_no: page.page,
      status: 'done',
      reading: 'ocr',
      warning: 'ocr',
      content: JSON.stringify(page),
    });
}

/**
 * Maps the file first (step "map" on the import card). `lessons` is the user's AI only when the
 * job allows mapping with it; otherwise the map is local and nothing is sent anywhere.
 */
export async function mapFirst(
  deps: SourcesDeps,
  job: JobRow,
  source: SourceRow,
  file: string,
  lessons: LessonDeps | null,
): Promise<MappedFile> {
  const steps: StepReport[] = [];
  const record = stepRecorder(deps, job.id);
  const onStep: OnStep = (report) => {
    steps.splice(0, steps.length, report);
    return record(report);
  };
  const mapped = await runStep(
    onStep,
    'map',
    async () => {
      const survey = await surveyed(deps, job, source, file);
      const strategy = enhanceOf(job).mapping ?? 'local';
      const run = await mapDocument(file, survey, strategy, {
        lessons,
        readScan: (name, page) => readScan(name, page, source.language),
      });
      await keepRead(deps, job, run.read);
      const textLayer = survey.pages.filter((page) => !survey.scanned.has(page.page));
      if (run.usage.length === 0) return { map: run.map, textLayer, job };
      const ai_usage = JSON.stringify(sumUsage(job.ai_usage, run.usage));
      await deps.imports.update(job.id, { ai_usage });
      return { map: run.map, textLayer, job: { ...job, ai_usage: JSON.parse(ai_usage) } };
    },
    ({ map }) => {
      const settled = map.sections.filter((section) => section.pattern !== null).length;
      return `${map.sections.length} sections, ${settled} settled`;
    },
  );
  return { ...mapped, steps };
}
