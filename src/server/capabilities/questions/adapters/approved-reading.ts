import type { Db } from '../../../platform/db/index.js';
import type { Approved, Reading } from '../domain/approved-answer.js';

/** What a saved question holds of an answer the user may have approved. */
export interface ApprovedRow {
  id: string;
  stem: string;
  options: unknown;
  answer_letters: string[];
  answer_provenance: string;
  ai_answer_accepted_at: Date | null;
  review_reasons: string[];
  file_answer: string | null;
  case_id: string | null;
  kind: 'mcq' | 'essay';
  multi_select: boolean;
}

/** The answer is the user's: set by hand, or accepted from their AI. */
const isApproved = (row: ApprovedRow) =>
  row.answer_provenance === 'manual' || row.ai_answer_accepted_at !== null;

interface ReadSnapshot {
  stem: string;
  options: Reading['options'];
  answer_letters: string[];
  review_reasons: string[];
}

/**
 * The approved question with the reading it came from: the last version an import wrote (the
 * AI or the user may have changed the text since), and its shared case, which only imports set.
 * Null when the question has no answer the user approved.
 */
export async function approvedReading(
  db: Db,
  row: ApprovedRow | undefined,
): Promise<Approved | null> {
  if (!row || !isApproved(row)) return null;
  const read = await db
    .selectFrom('question_version')
    .select('snapshot')
    .where('question_id', '=', row.id)
    .where('origin', '=', 'import')
    .orderBy('version', 'desc')
    .executeTakeFirst();
  const shared = row.case_id
    ? await db
        .selectFrom('question_case')
        .select('text')
        .where('id', '=', row.case_id)
        .executeTakeFirst()
    : undefined;
  const caseText = shared?.text ?? null;
  const pictures = await db
    .selectFrom('media')
    .select(['placement', 'width', 'height', 'sha256'])
    .where('question_id', '=', row.id)
    .orderBy('position')
    .execute();
  const last = read?.snapshot as ReadSnapshot | undefined;
  return {
    stem: row.stem,
    options: row.options as Reading['options'],
    answers: row.answer_letters,
    reasons: row.review_reasons,
    fileAnswer: row.file_answer,
    caseText,
    kind: row.kind,
    multiSelect: row.multi_select,
    pictures,
    lastRead: last
      ? {
          stem: last.stem,
          options: last.options,
          answers: last.answer_letters,
          reasons: last.review_reasons,
          caseText,
        }
      : null,
  };
}
