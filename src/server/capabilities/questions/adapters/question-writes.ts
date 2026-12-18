import type { Db } from '../../../platform/db/index.js';
import { suggestPlace, type ChapterNames } from '../domain/classify.js';
import {
  carryApproval,
  newlyDisputed,
  reasonsCarried,
  reasonsRead,
  sameCase,
  type Approved,
} from '../domain/approved-answer.js';
import { eligibilityOf, type AnswerProvenance, type ImportedQuestion } from '../domain/imported.js';

export interface Place {
  ownerId: string;
  bankId: string;
  sourceId: string;
}

type Existing = Awaited<ReturnType<typeof existingAt>>;

const existingAt = (db: Db, place: Place, question: ImportedQuestion, occurrence: number) =>
  db
    .selectFrom('question')
    .selectAll()
    .where('owner_id', '=', place.ownerId)
    .where('source_id', '=', place.sourceId)
    .where('source_page', '=', question.page)
    .where('source_number', '=', question.number)
    .where('source_occurrence', '=', occurrence)
    // A copy in another bank (FR-03-009) is the owner's own; re-imports leave it alone.
    .where('copied_from', 'is', null)
    .executeTakeFirst();

interface Answer {
  answer_letter: string | null;
  answer_letters: string[];
  answer_provenance: AnswerProvenance;
  answer_evidence: string | null;
  file_answer: string | null;
  ai_answer_accepted_at: Date | null;
}

const freshAnswer = (question: ImportedQuestion): Answer => ({
  answer_letter: question.answers[0] ?? null,
  answer_letters: question.answers,
  answer_provenance: question.provenance,
  answer_evidence: question.evidence,
  file_answer: null,
  ai_answer_accepted_at: null,
});

/** The approved answer as it is saved. */
const savedAnswer = (existing: NonNullable<Existing>) => ({
  answer_letter: existing.answer_letter,
  answer_letters: existing.answer_letters,
  answer_provenance: existing.answer_provenance,
  answer_evidence: existing.answer_evidence,
  file_answer: existing.file_answer,
  ai_answer_accepted_at: existing.ai_answer_accepted_at,
});

/** Taxonomy the user chose stays; otherwise a fresh suggestion from the bank's names. */
function placeFields(
  question: ImportedQuestion,
  existing: Existing,
  chapters: readonly ChapterNames[],
) {
  if (existing?.classification === 'manual')
    return {
      chapter_id: existing.chapter_id,
      topic_id: existing.topic_id,
      classification: 'manual',
    };
  const text = `${question.stem} ${question.explanation ?? ''}`;
  const place = suggestPlace(text, chapters);
  return place
    ? { chapter_id: place.chapterId, topic_id: place.topicId, classification: 'suggested' }
    : { chapter_id: null, topic_id: null, classification: 'none' };
}

const sameText = (a: string | null, b: string | null) =>
  (a ?? '').replace(/\s+/g, ' ').trim() === (b ?? '').replace(/\s+/g, ' ').trim();

/** The fresh reading differs from the owner's edited text somewhere. */
function readingDiffers(question: ImportedQuestion, existing: NonNullable<Existing>) {
  const options = existing.options as { letter: string; text: string }[];
  return (
    !sameText(question.stem, existing.stem) ||
    !sameText(question.explanation, existing.explanation) ||
    question.options.length !== options.length ||
    question.options.some(
      (o, i) => o.letter !== options[i]?.letter || !sameText(o.text, options[i]?.text ?? ''),
    )
  );
}

/** A question's text as this import read it. */
export const freshText = (question: ImportedQuestion) => ({
  kind: question.kind,
  stem: question.stem,
  options: JSON.stringify(question.options),
  multi_select: question.multiSelect,
  explanation: question.explanation,
  reimport_text: null,
  // The book's own text again: badges of what an AI once changed in it no longer apply (M50).
  ai_changes: [],
});

/** What an import writes of a question's text and answer, and the reasons it leaves. */
interface Content {
  fields: ReturnType<typeof freshText> | { reimport_text: string | null };
  answer: Answer;
  reasons: readonly string[];
}

/** The approved answer as it is saved, beside the file's when it now prints another. */
const approvedAnswer = (
  question: ImportedQuestion,
  existing: NonNullable<Existing>,
  approved: Approved,
): Answer => ({
  ...savedAnswer(existing),
  file_answer: newlyDisputed(approved, question)
    ? (question.answers[0] ?? null)
    : existing.file_answer,
});

/**
 * The owner edited the text (FR-10-006): it stays, with the answer they approved on it, and a
 * different fresh reading is kept aside to compare.
 */
function besideEdited(
  question: ImportedQuestion,
  existing: NonNullable<Existing>,
  approved: Approved | null,
): Content {
  const { stem, options, explanation } = question;
  const differs = readingDiffers(question, existing);
  const aside = JSON.stringify({ stem, options, explanation });
  const flagged = differs || (approved !== null && !sameCase(approved, question));
  // Letters of a different reading name other options, so only the same one can dispute.
  const answer = differs || !approved ? null : approvedAnswer(question, existing, approved);
  const reasons = approved ? reasonsRead(approved, question) : question.reasons;
  return {
    fields: { reimport_text: differs ? aside : null },
    answer: answer ?? (approved ? savedAnswer(existing) : freshAnswer(question)),
    reasons: flagged ? [...reasons, 'reimport_differs'] : reasons,
  };
}

/** An answer the user approved, on a question whose text they left as the import or AI wrote it. */
function withApproved(
  question: ImportedQuestion,
  existing: NonNullable<Existing>,
  approved: Approved,
): Content {
  const carried = carryApproval(approved, question);
  if (carried.kind === 'changed')
    return {
      fields: freshText(question),
      answer: freshAnswer(question),
      reasons: [...question.reasons, 'reimport_differs'],
    };
  const answer = approvedAnswer(question, existing, approved);
  if (carried.kind === 'kept')
    return {
      fields: { reimport_text: null },
      answer,
      reasons: reasonsCarried(approved, question),
    };
  const { answers, moved } = carried;
  const file = newlyDisputed(approved, question)
    ? answer.file_answer
    : (moved.get(existing.file_answer ?? '') ?? null);
  return {
    fields: freshText(question),
    answer: {
      ...answer,
      answer_letter: answers[0] ?? null,
      answer_letters: answers,
      file_answer: file,
    },
    reasons: reasonsRead(approved, question),
  };
}

function contentOf(
  question: ImportedQuestion,
  existing: Existing,
  approved: Approved | null,
): Content {
  if (existing?.owner_edited_at) return besideEdited(question, existing, approved);
  if (existing && approved) return withApproved(question, existing, approved);
  // A question flagged as changed under an approval stays flagged until the user looks at it.
  const flagged = existing?.review_reasons.includes('reimport_differs') === true;
  return {
    fields: freshText(question),
    answer: freshAnswer(question),
    reasons: flagged ? [...question.reasons, 'reimport_differs'] : question.reasons,
  };
}

/**
 * The values an import writes for one question, keeping what the user decided: `approved` is the
 * answer they set or accepted, with the reading it was approved on.
 */
export function importedValues(
  question: ImportedQuestion,
  existing: Existing,
  chapters: readonly ChapterNames[],
  approved: Approved | null = null,
) {
  const { fields, answer, reasons } = contentOf(question, existing, approved);
  const status =
    existing?.status === 'excluded'
      ? 'excluded'
      : eligibilityOf({
          kind: 'kind' in fields || !existing ? question.kind : existing.kind,
          answers: answer.answer_letters,
          provenance: answer.answer_provenance,
          reasons,
          aiAccepted: answer.ai_answer_accepted_at !== null,
        });
  return {
    ...fields,
    ...answer,
    ...placeFields(question, existing, chapters),
    review_reasons: [...reasons],
    status,
  };
}

/** Whether the import wrote the file's own text: only then is the version the file's reading. */
export const wroteReading = (values: object) => 'stem' in values;

/** Replaces the suggested tags of a question; tags the user set by hand stay (FR-11-004). */
export async function writeSuggestedTags(
  db: Db,
  ownerId: string,
  questionId: string,
  tagIds: readonly string[],
) {
  await db
    .deleteFrom('question_tag')
    .where('question_id', '=', questionId)
    .where('origin', '=', 'suggested')
    .execute();
  await addSuggestedTags(db, ownerId, questionId, tagIds);
}

/**
 * Adds suggested tags to a question (the AI's labels, M41): a tag it already has, by any origin
 * (the owner's own, the file's), stays as it is.
 */
export async function addSuggestedTags(
  db: Db,
  ownerId: string,
  questionId: string,
  tagIds: readonly string[],
) {
  if (tagIds.length === 0) return;
  await db
    .insertInto('question_tag')
    .values(
      tagIds.map((tag_id) => ({
        question_id: questionId,
        tag_id,
        owner_id: ownerId,
        origin: 'suggested' as const,
      })),
    )
    .onConflict((conflict) => conflict.columns(['question_id', 'tag_id']).doNothing())
    .execute();
}

export { existingAt };
