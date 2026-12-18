import type { ImportOutcome } from '../../../../contracts/sources.js';
import type { JobRow } from '../adapters/import-repository.js';
import type { SourcesDeps } from './deps.js';
import { reasonCounts } from './pipeline-report.js';

// M50: an import's report says what the file holds now, counted from its saved questions. An AI
// step that finished is no proof that the questions are whole, answered or ready to study.

/** Stages after which the file's questions are what this job left. */
const ENDED: ReadonlySet<JobRow['stage']> = new Set([
  'completed',
  'needs_review',
  'partial_failure',
]);

const filled = (text: string | null) => (text ?? '').trim().length > 0;

/** The file's own questions (not copies in other banks), and those a reread set aside. */
async function ownQuestions(deps: SourcesDeps, job: JobRow) {
  const all = await deps.questions.questionsOfSource(job.owner_id, job.source_id);
  const own = all.filter((row) => row.copied_from === null);
  const aside = own.filter((row) => row.status === 'archived');
  return { rows: own.filter((row) => row.status !== 'archived'), setAside: aside.length };
}

/** The reason a ready question carries when a reading of the book again did not find it. */
const NOT_FOUND_AGAIN = 'not_found_again';

const operationOf = (job: JobRow): ImportOutcome['operation'] => {
  if (job.ai_mode === 'recheck') return 'recheck';
  return job.reread ? 'reread' : 'import';
};

/** What the file holds once the job ended; null while it runs or after it failed. */
export async function importOutcome(deps: SourcesDeps, job: JobRow): Promise<ImportOutcome | null> {
  if (!ENDED.has(job.stage)) return null;
  const { rows, setAside } = await ownQuestions(deps, job);
  const media = await deps.questions.mediaOfSource(job.owner_id, job.source_id);
  const pictured = new Set(media.map((row) => row.question_id));
  const kept = rows.filter((row) => row.status !== 'excluded');
  const held = kept.filter((row) => row.status !== 'eligible');
  return {
    operation: operationOf(job),
    retried: job.attempts > 1,
    questions: kept.length,
    ready: kept.length - held.length,
    held: held.length,
    excluded: rows.length - kept.length,
    setAside,
    notFoundAgain: kept.filter((row) => row.review_reasons.includes(NOT_FOUND_AGAIN)).length,
    withSourceAnswer: kept.filter((row) => row.answer_provenance === 'source').length,
    withExplanation: kept.filter((row) => filled(row.explanation)).length,
    withPictures: kept.filter((row) => pictured.has(row.id)).length,
    aiChanged: kept.filter((row) => row.ai_changes.length > 0).length,
    heldReasons: reasonCounts(held.map((row) => ({ ...row, status: 'needs_review' }))),
  };
}
