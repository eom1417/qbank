import { explanationStart, inlineAnswer, isKeyHeading } from '../../domain/key-lines.js';
import { optionLabel, questionLabel } from '../../domain/labels.js';
import type { Doubt, DraftQuestion, FileLines } from '../contract.js';
import { textOf, type CheckContext } from './question-lines.js';

type QuestionCheck = (q: DraftQuestion, index: number, ctx: CheckContext) => Doubt[];

const bare = (text: string) => optionLabel(text)?.text ?? text;

/** An option's text without its printed label. */
export const optionText = (file: FileLines, lines: number[]): string => bare(textOf(file, lines));

const holdsWords = (text: string) =>
  inlineAnswer(text) !== null || explanationStart(text) !== null || isKeyHeading(text);

/** The roles read the option's letter in doubt (one OCR lost, taken from its place). */
const doubtfulLetter = (lines: number[], { roles }: CheckContext) =>
  (roles.get(lines[0] ?? -1)?.confidence ?? 1) < 0.5;

/** The options are lettered A, B, C… with none skipped, repeated or read in doubt. */
function labelsInOrder(q: DraftQuestion, ctx: CheckContext): boolean {
  const indexes = q.options.map(
    (o) => optionLabel(textOf(ctx.file, o.lines.slice(0, 1)))?.index ?? o.letter.charCodeAt(0) - 65,
  );
  const inOrder = indexes.every((value, at) => value === at);
  return inOrder && !q.options.some((o) => doubtfulLetter(o.lines, ctx));
}

export const optionSequence: QuestionCheck = (q, index, ctx) => {
  if (labelsInOrder(q, ctx)) return [];
  const lines = q.options.flatMap((o) => o.lines.slice(0, 1));
  return [
    { check: 'option_sequence', question: index, lines, detail: 'Option labels skip or repeat.' },
  ];
};

/** A line after the option's first whose role the roles step left in doubt. */
const doubtedLine = (lines: number[], { roles }: CheckContext) =>
  lines.slice(1).some((id) => {
    const role = roles.get(id);
    return !!role && (role.role === 'unknown' || role.confidence < 0.5);
  });

const holdsDetail = (words: boolean, long: boolean) => {
  if (words) return 'An option holds answer or explanation words.';
  return long
    ? 'An option is far longer than the file’s options.'
    : 'An option holds a line of unclear role.';
};

/** Below this many words an option is a term, however long its words: it holds nothing else. */
const SENTENCE_WORDS = 12;

/** Far longer than the file's options, and as long as a sentence: other text may be in it. */
const tooLong = (text: string, medianOption: number) =>
  medianOption > 0 &&
  text.length > 3 * medianOption &&
  text.split(/\s+/).filter(Boolean).length > SENTENCE_WORDS;

/** No more than this many times its longest sibling: the question's options are all long. */
const SIBLING_FACTOR = 2;

/** Far longer than the file's options and than its own question's other options (M50). */
function outgrows(q: DraftQuestion, option: DraftQuestion['options'][number], ctx: CheckContext) {
  const text = optionText(ctx.file, option.lines);
  const siblings = q.options.filter((other) => other !== option);
  const longest = Math.max(0, ...siblings.map((o) => optionText(ctx.file, o.lines).length));
  return tooLong(text, ctx.medianOption) && text.length > SIBLING_FACTOR * longest;
}

export const optionHoldsOther: QuestionCheck = (q, index, ctx) =>
  q.options.flatMap((option): Doubt[] => {
    const { file } = ctx;
    const words = option.lines.some((id) => holdsWords(bare(textOf(file, [id]))));
    const long = outgrows(q, option, ctx);
    const doubted = doubtedLine(option.lines, ctx);
    if (!words && !long && !doubted) return [];
    const detail = holdsDetail(words, long);
    // Only long, in a complete sequence, with no answer words: said, it holds nothing (DEC-54 §7).
    const harmless = !words && !doubted && labelsInOrder(q, ctx);
    return [
      { check: 'option_holds_other', question: index, lines: option.lines, detail, harmless },
    ];
  });

export const answerInOptions: QuestionCheck = (q, index) => {
  if (!q.answer || q.options.length === 0) return [];
  const letters = new Set(q.options.map((o) => o.letter));
  if (q.answer.letters.every((letter) => letters.has(letter))) return [];
  return [
    {
      check: 'answer_in_options',
      question: index,
      lines: q.answer.lines,
      detail: 'The answer names a letter the question has no option for.',
    },
  ];
};

/** The lines of the numbered list an explanation holds ("1. …", "2. …"), in order. */
function listLines(q: DraftQuestion, file: FileLines): number[] {
  const items: number[] = [];
  for (const id of q.explanation) {
    const label = questionLabel(file.lines[id]?.text ?? '');
    if (label && !label.prefixed && label.number === items.length + 1) items.push(id);
  }
  return items;
}

/** The last number of the list an explanation ends in ("1. …", "2. …" → 2); 0 without one. */
const listEnd = (q: DraftQuestion, file: FileLines): number => listLines(q, file).length;

/** The label goes on from the list the question before it ends its explanation with. */
function continuesList(before: DraftQuestion, labelLine: number, file: FileLines): boolean {
  const label = questionLabel(file.lines[labelLine]?.text ?? '');
  if (!label || label.prefixed) return false;
  const ownNumbering = !before.numberInferred && before.number + 1 === label.number;
  const end = listEnd(before, file);
  return !ownNumbering && end >= 2 && label.number === end + 1;
}

/**
 * "1. …", "2. …" in an explanation, then "3. …" as the next question's label: the label is the
 * list's next item, so the explanation's end is in that question's stem (A1). Two printed
 * question numbers that follow on are the file's own numbering, not a list.
 */
export function listIntoQuestion(questions: DraftQuestion[], file: FileLines): Doubt[] {
  return questions.flatMap((q, index): Doubt[] => {
    const before = questions[index - 1];
    const { labelLine } = q;
    if (!before || labelLine === null || !continuesList(before, labelLine, file)) return [];
    const detail = 'A numbered list of the explanation goes on as this question’s label.';
    return [index - 1, index].map((question) => ({
      check: 'list_into_question' as const,
      question,
      lines: [labelLine],
      detail,
    }));
  });
}

/**
 * A question label or a run of option labels inside an explanation: a question it swallowed.
 * The items of a numbered list ("1. …", "2. …", two or more) are the explanation's own (M50).
 */
export const explanationHoldsQuestion: QuestionCheck = (q, index, { file }) => {
  const list = listLines(q, file);
  const listed = new Set(list.length >= 2 ? list : []);
  const labels = q.explanation.map((id) => {
    const text = file.lines[id]?.text ?? '';
    const question = questionLabel(text) !== null && !listed.has(id);
    return { id, question, option: optionLabel(text) };
  });
  const lines = labels.flatMap((item, at) => {
    const prev = labels[at - 1]?.option;
    const run = item.option && prev && item.option.index === prev.index + 1;
    return item.question || run ? [item.id] : [];
  });
  if (lines.length === 0) return [];
  return [
    {
      check: 'explanation_holds_question',
      question: index,
      lines,
      detail: 'The explanation holds a question label or consecutive option labels.',
    },
  ];
};
