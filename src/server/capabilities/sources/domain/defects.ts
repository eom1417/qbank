import type { ReviewReason } from '../../questions/index.js';
import { explanationClaim, explanationStart, inlineAnswer, isKeyHeading } from './key-lines.js';

/** What defect detection needs of a question. */
interface Checked {
  kind: 'mcq' | 'essay';
  stem: string;
  options: readonly { text: string }[];
  /** The answer letters, when known: a lettered answer means the question had options. */
  answers?: readonly string[];
  /** The book's explanation: options read into it are options lost from the question. */
  explanation?: string | null;
}

/** Below this share of ordinary characters a text is garbled (a broken font, OCR noise). */
const MIN_READABLE_SHARE = 0.85;
const READABLE = /[\p{L}\p{N}\p{M}\s.,;:!?'"()[\]\-–—/%+=<>°×·…،؛؟«»]/u;

const normalized = (text: string) => text.toLocaleLowerCase().replace(/\s+/g, ' ').trim();
const wordsOf = (text: string) => normalized(text).split(' ').filter(Boolean);

function garbled(text: string): boolean {
  const chars = [...text];
  if (chars.length < 8) return false;
  if (text.includes('�')) return true;
  return chars.filter((char) => READABLE.test(char)).length / chars.length < MIN_READABLE_SHARE;
}

/** A stem that asks to choose among options: without them it lost its options. */
const ASKS_TO_CHOOSE = /\b(of the following|(choose|select) (the|one|all|two))\b/i;
/** An option label inside running text: "A. …", "A.word", "C) …", "(b) …". */
const LABEL_IN_TEXT = /(?:^|\s|\()(?:([A-E])[.)]\s?(?=[\p{L}\p{N}])|\(([a-e])\)\s)/gu;

/** The text holds the option labels A, B and C: options were read as running text. */
function labelledOptionsIn(text: string): boolean {
  const letters = new Set(
    [...text.matchAll(LABEL_IN_TEXT)].map((m) => (m[1] ?? m[2] ?? '').toUpperCase()),
  );
  return ['A', 'B', 'C'].every((letter) => letters.has(letter));
}

/**
 * Whether a question without options should have had them (M41): it has a lettered answer, it
 * asks to choose ("of the following"), or its stem or explanation holds lettered option lines. Such a question is a multiple choice
 * whose options were lost, never an open question; a stem that asks nothing of the kind stays
 * open.
 */
export function expectsOptions(question: Omit<Checked, 'kind' | 'options'>): boolean {
  return (
    (question.answers?.length ?? 0) > 0 ||
    ASKS_TO_CHOOSE.test(question.stem) ||
    labelledOptionsIn(question.stem) ||
    labelledOptionsIn(question.explanation ?? '')
  );
}

/**
 * Words of an option that hold another part of the page: an answer line or the explanation. A
 * key heading counts only on a later line: an option that is just the word "Key" is an option.
 */
const holdsOtherWords = (text: string) =>
  inlineAnswer(text) !== null ||
  explanationStart(text) !== null ||
  text.split('\n').slice(1).some(isKeyHeading) ||
  explanationClaim(text) !== null;

/** An option far longer than its siblings, as long as a paragraph: the explanation leaked in. */
const LEAK_WORDS = 40;
const LEAK_RATIO = 4;

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

function leaked(options: readonly { text: string }[]): boolean {
  return options.some((option, index) => {
    const others = options.filter((_, at) => at !== index).map((o) => o.text.length);
    const words = wordsOf(option.text).length;
    return words > LEAK_WORDS && option.text.length > LEAK_RATIO * Math.max(median(others), 1);
  });
}

/** Words that join a real option ("I and II", "none of the above"), never a table's cell. */
const JOINING = new Set([
  'and',
  'or',
  'of',
  'the',
  'with',
  'to',
  'in',
  'not',
  'but',
  'all',
  'none',
]);
const TABLE_VOCABULARY = 6;
const TABLE_CELLS = 3;

/**
 * The options are the rows of a table whose headers were lost: every option is three or more
 * cells from the same few values ("Increased Normal Increased"), and some option repeats one.
 * Without the column headers the options cannot be told apart by meaning.
 */
function headerlessRows(options: readonly { text: string }[]): boolean {
  if (options.length < 3) return false;
  const rows = options.map((option) => wordsOf(option.text));
  if (rows.some((row) => row.length < TABLE_CELLS)) return false;
  const vocabulary = new Set(rows.flat());
  if (vocabulary.size > TABLE_VOCABULARY || [...vocabulary].some((w) => JOINING.has(w)))
    return false;
  return rows.some((row) => new Set(row).size < row.length);
}

/** Options that cannot be shown as they are (M41): the explanation in them, or a table's lost headers. */
function malformedOptions(options: readonly { text: string }[]): boolean {
  return (
    options.some((option) => holdsOtherWords(option.text)) ||
    leaked(options) ||
    headerlessRows(options)
  );
}

/**
 * Defects the rules can prove (FR-08-001, DEC-04: proven errors only): repeated options, a
 * multiple-choice question with fewer than two options (an optionless question that should
 * have had them included, M41), options holding other text or a table without its headers
 * (M41), garbled text. Each holds the question for review; nothing is rewritten here.
 */
export function defectsOf(question: Checked): ReviewReason[] {
  const reasons: ReviewReason[] = [];
  const choice = question.kind === 'mcq' || expectsOptions(question);
  if (choice && question.options.length < 2) reasons.push('too_few_options');
  const texts = question.options.map((option) => normalized(option.text)).filter(Boolean);
  if (new Set(texts).size < texts.length) reasons.push('duplicate_options');
  if (malformedOptions(question.options)) reasons.push('malformed_options');
  if ([question.stem, ...question.options.map((o) => o.text)].some(garbled))
    reasons.push('garbled_text');
  return reasons;
}

/** The reasons `defectsOf` decides: recomputed from a question's text whenever it changes. */
export const DEFECT_REASONS: ReadonlySet<ReviewReason> = new Set([
  'too_few_options',
  'duplicate_options',
  'malformed_options',
  'garbled_text',
]);
