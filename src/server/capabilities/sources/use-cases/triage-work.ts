import type { QuestionRow } from '../../questions/index.js';
import type { TriageQuestion } from '../domain/triage/batch.js';
import type { Reshaped } from '../domain/triage/reshape.js';

export type Option = { letter: string; label: string; text: string };

/** Questions whose status follows the rules (an excluded or archived one is the owner's call). */
export const isOpen = (row: QuestionRow) =>
  row.status === 'needs_review' || row.status === 'eligible' || row.status === 'detected';

/**
 * Questions the AI may change: not the owner's own decisions (an answer they set, accepted or
 * edited), not multiple-select.
 */
export const triageable = (row: QuestionRow) =>
  isOpen(row) &&
  row.answer_provenance !== 'manual' &&
  row.owner_edited_at === null &&
  row.ai_answer_accepted_at === null &&
  !row.multi_select;

/**
 * Answers that vote like the file's: printed or marked, read by the AI, verified before, or the
 * file's answer an earlier triage disputed.
 */
const PRIOR: ReadonlySet<string> = new Set(['source', 'ai_suggested', 'ai_verified', 'conflict']);

/** The answer the question already has, if any: overturned only as the file's would be. */
export const fileAnswerOf = (row: QuestionRow) =>
  PRIOR.has(row.answer_provenance) ? row.answer_letter : null;

/** What a student sees with a question before the reveal, besides its text (A2). */
export interface SeenWith {
  case: string | null;
  /** The pictures as PNG, base64. */
  pictures: readonly string[];
}

/** One question on its way through the AI: its saved row, as asked, and as improved. */
export interface Work {
  row: QuestionRow;
  question: TriageQuestion;
  improved: Reshaped | null;
  /** Its case and pictures, shown to the solvers with its text; null when it has none. */
  context: SeenWith | null;
  /** The question needs a case or a picture that could not be shown: it is not verified. */
  unseen: boolean;
}

/**
 * Reasons that say a part of the question is missing or misplaced: models that read only its
 * words would judge another question (A1).
 */
const PART_MISSING: ReadonlySet<string> = new Set([
  'media_not_kept',
  'picture_unreadable',
  'picture_place_unsure',
  'detection_doubt',
  'unread_question_text',
  'unreadable_page',
]);

/** Whether the models see all the question needs: only then can they check its answer. */
export const seesAll = (work: Work) =>
  !work.unseen && !work.row.review_reasons.some((reason) => PART_MISSING.has(reason));

export interface Shown {
  stem: string;
  options: Option[];
  /** The file's answer in the shown letters: its own, or the one its text gave (a scan). */
  file: string | null;
  printed: boolean;
}

/**
 * The options as printed: when nothing was added (the order stays), each original option keeps
 * the label the page printed (أ, ب, a.); new or reordered options are labelled by their letter.
 */
function printedLabels(improved: Reshaped, original: readonly Option[]): Option[] {
  if (improved.added.size > 0) return improved.options;
  const labels = new Map(
    [...improved.moved].map(([from, now]) => [now, original.find((o) => o.letter === from)?.label]),
  );
  return improved.options.map((o) => ({ ...o, label: labels.get(o.letter) ?? o.label }));
}

/** The question as the models see it: improved when the organizer's reply was accepted. */
export function shown(work: Work): Shown {
  const file = fileAnswerOf(work.row);
  const options = work.row.options as Option[];
  if (!work.improved) return { stem: work.row.stem, options, file, printed: false };
  const moved = file ? (work.improved.moved.get(file) ?? null) : null;
  const printed = moved === null ? work.improved.printed : null;
  return {
    stem: work.improved.stem,
    options: printedLabels(work.improved, options),
    file: moved ?? printed,
    printed: printed !== null,
  };
}

export const asTriage = (
  id: string,
  view: { stem: string; options: Option[] },
): TriageQuestion => ({
  id,
  stem: view.stem,
  options: view.options.map(({ letter, text }) => ({ letter, text })),
});

/**
 * The questions the AI may work on, each with its id in the batch ("q1", "q2"…). `contexts`: the
 * case and pictures of each question that has any, or 'missing' when one could not be loaded.
 */
export const worksOf = (
  rows: readonly QuestionRow[],
  contexts: ReadonlyMap<string, SeenWith | 'missing'>,
): Work[] =>
  rows.filter(triageable).map((row, index) => {
    const context = contexts.get(row.id) ?? null;
    return {
      row,
      question: asTriage(`q${index + 1}`, { stem: row.stem, options: row.options as Option[] }),
      improved: null,
      context: context === 'missing' ? null : context,
      unseen: context === 'missing',
    };
  });

/** Reasons the improver's organizing may answer: text that hides the question's parts. */
const TEXT_REASONS: ReadonlySet<string> = new Set(['empty_stem', 'ai_read', 'essay']);

/**
 * Whether a question goes to the improver (M41), the same rule for every import and re-check:
 * the owner chose polishing, or new options it lacks; or its text needs organizing: a proven
 * defect (options lost or holding other text), no answer yet (its text may print one), or a
 * reason only organizing answers. A clean question with its answer is not sent.
 */
export function needsImproving(
  work: Work,
  rules: { organize: boolean; polish: string; most: number },
  defects: readonly string[],
): boolean {
  const options = (work.row.options as unknown[]).length;
  const disordered =
    defects.length > 0 ||
    work.row.answer_letters.length === 0 ||
    work.row.review_reasons.some((reason) => TEXT_REASONS.has(reason));
  return rules.polish !== 'off' || rules.most > options || (rules.organize && disordered);
}
