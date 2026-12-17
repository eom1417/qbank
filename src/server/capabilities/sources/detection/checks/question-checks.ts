import { questionLabel } from '../../domain/labels.js';
import type { Doubt, DraftQuestion, FileLines } from '../contract.js';
import { partsInOrder, textOf, type CheckContext } from './question-lines.js';

type QuestionCheck = (q: DraftQuestion, index: number, ctx: CheckContext) => Doubt[];

const one = (check: Doubt['check'], question: number, lines: number[], detail: string): Doubt[] => [
  { check, question, lines, detail },
];

/**
 * A question with no number read. In the file's own text that is how the file is printed, and
 * harmless; on a line OCR read, the label may be there and lost, with words of the question.
 */
export const numberCheck: QuestionCheck = (q, index, { file }) => {
  if (!q.numberInferred) return [];
  const lines = q.labelLine === null ? q.stem.slice(0, 1) : [q.labelLine];
  const harmless = lines.length > 0 && lines.every((id) => file.lines[id]?.source === 'text');
  const detail = 'The file printed no number; it was inferred.';
  return [{ check: 'number', question: index, lines, detail, harmless }];
};

/**
 * The words after the printed label on the label line, then the stem lines. A question the file
 * did not number opens with its own words: its first line is stem, not a label.
 */
const stemText = (q: DraftQuestion, file: FileLines): string => {
  const head = q.labelLine === null ? '' : textOf(file, [q.labelLine]);
  const opening = questionLabel(head)?.text ?? (q.numberInferred ? head : '');
  return `${opening} ${textOf(file, q.stem)}`.trim();
};

export const stemCheck: QuestionCheck = (q, index, { file }) =>
  stemText(q, file) === '' && q.pictures.length === 0
    ? one(
        'stem',
        index,
        q.labelLine === null ? [] : [q.labelLine],
        'The question has no stem text.',
      )
    : [];

const ENDS_SENTENCE = /[.?!:;؟)\]]\s*$/;
/** Roles whose words may run on into the next line. */
const PROSE: ReadonlySet<string> = new Set(['explanation', 'stem', 'case']);

/** A line that starts in small letters, after words that did not end their sentence. */
function goesOn(id: number, { file, roles }: CheckContext): boolean {
  const before = file.lines[id - 1];
  if (!before || !PROSE.has(roles.get(before.id)?.role ?? '')) return false;
  return /^\s*\p{Ll}/u.test(file.lines[id]?.text ?? '') && !ENDS_SENTENCE.test(before.text);
}

/**
 * The question's first words go on from a sentence the line before it left open: its opening
 * (the patient, the case) was read into something else, and is missing here (A1).
 */
export const openingCheck: QuestionCheck = (q, index, ctx) => {
  const [first] = [...q.caseLines, ...(q.labelLine === null ? [] : [q.labelLine]), ...q.stem];
  return first !== undefined && goesOn(first, ctx)
    ? one('stem', index, [first], 'The question starts in the middle of a sentence.')
    : [];
};

export const partsInOrderCheck: QuestionCheck = (q, index) => {
  const parts = partsInOrder(q);
  const broken = parts.findIndex((id, at) => at > 0 && id <= (parts[at - 1] ?? -1));
  return broken === -1
    ? []
    : one('parts_in_order', index, parts, 'The question’s lines jump back in reading order.');
};

export const caseLinkCheck: QuestionCheck = (q, index, { file }) =>
  q.caseLines.length > 0 && textOf(file, q.caseLines) === ''
    ? one('case_link', index, q.caseLines, 'The shared case linked to this question has no text.')
    : [];

export const keyUseQuestion: QuestionCheck = (q, index) =>
  q.conflicts.length > 0
    ? one(
        'key_use',
        index,
        q.answer?.lines ?? [],
        `Two answers disagree: ${q.conflicts.join('; ')}`,
      )
    : [];
