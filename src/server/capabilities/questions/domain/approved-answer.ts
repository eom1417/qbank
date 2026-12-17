import { ANSWER_DISPUTES, type ImportedQuestion } from './imported.js';

// A1 (DEC-33): an answer the user approved (set by hand, or accepted from their AI) is theirs
// for the question they saw. A later import keeps it when the file still reads as that question,
// by the words of its right options, never by their letters alone; anything else is a new
// question to approve, and the approved one stays in the question's history.

interface Option {
  letter: string;
  text: string;
}

/** A question as it was read or approved: its words, its right options and its shared case. */
export interface Reading {
  stem: string;
  options: readonly Option[];
  answers: readonly string[];
  /** The shared case's words, when the question has one. */
  caseText?: string | null | undefined;
}

export interface Approved extends Reading {
  /** The last import's reading, before the AI or the user changed it; null when unknown. */
  lastRead: (Reading & { reasons: readonly string[] }) | null;
  reasons: readonly string[];
  /** The file's own answer when it is not the approved one, as the user was shown it. */
  fileAnswer: string | null;
}

/** What becomes of an approved answer when the file is read again. */
export type Carried =
  /** The file reads as before: the approved question stays as it is. */
  | { kind: 'kept' }
  /** The approved question with its options in another order: the same options are right. */
  | { kind: 'moved'; answers: string[]; moved: ReadonlyMap<string, string> }
  /** Another text, case or options: the approval does not pass on. */
  | { kind: 'changed' };

const plain = (text: string | null | undefined) =>
  (text ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim();

export const sameCase = (a: Pick<Reading, 'caseText'>, b: Pick<Reading, 'caseText'>) =>
  plain(a.caseText) === plain(b.caseText);

/** Word for word, option by option. */
const readsAs = (a: Reading, b: Reading) =>
  plain(a.stem) === plain(b.stem) &&
  sameCase(a, b) &&
  a.options.length === b.options.length &&
  a.options.every((option, at) => {
    const other = b.options[at];
    return option.letter === other?.letter && plain(option.text) === plain(other.text);
  });

/** The right options' words, in one order; null when a letter names no option. */
function rightTexts(reading: Reading): string[] | null {
  const texts = reading.answers.map((letter) =>
    reading.options.find((option) => option.letter === letter),
  );
  return texts.every((option) => option !== undefined)
    ? texts.map((option) => plain(option?.text ?? '')).sort()
    : null;
}

/** The same stem, case and options in another order: each option's letter then and now. */
function movedLetters(approved: Reading, fresh: Reading): Map<string, string> | null {
  const words = (reading: Reading) => reading.options.map((option) => plain(option.text)).sort();
  const [was, now] = [words(approved), words(fresh)];
  const same = plain(approved.stem) === plain(fresh.stem) && sameCase(approved, fresh);
  // Two options with the same words cannot be told apart once the order changed.
  if (!same || was.join('\n') !== now.join('\n') || new Set(now).size < now.length) return null;
  const letterOf = new Map(fresh.options.map((option) => [plain(option.text), option.letter]));
  return new Map(
    approved.options.map((option) => [option.letter, letterOf.get(plain(option.text)) ?? '']),
  );
}

export function carryApproval(approved: Approved, fresh: Reading): Carried {
  if (readsAs(approved, fresh) || (approved.lastRead && readsAs(approved.lastRead, fresh)))
    return { kind: 'kept' };
  const moved = movedLetters(approved, fresh);
  const answers = approved.answers.flatMap((letter) => moved?.get(letter) ?? []).sort();
  return moved && answers.length === approved.answers.length
    ? { kind: 'moved', answers, moved }
    : { kind: 'changed' };
}

/**
 * The file now prints another answer than the approved one, and the user was never shown it:
 * neither its last reading nor the answer beside theirs had it.
 */
export function newlyDisputed(approved: Approved, fresh: ImportedQuestion): boolean {
  if (fresh.provenance !== 'source' || fresh.answers.length === 0) return false;
  const answer = (reading: Reading) => rightTexts(reading)?.join('\n');
  const shown = approved.fileAnswer ? [{ ...approved, answers: [approved.fileAnswer] }] : [];
  const known = [approved, ...shown, ...(approved.lastRead ? [approved.lastRead] : [])];
  return !known.map(answer).includes(answer(fresh));
}

/** The file contradicts itself about the answer, so it is not a quiet gap the approval fills. */
const CONTRADICTIONS = new Set(['key_conflict', 'explanation_conflict', 'answer_conflict']);

/** What this reading found that the approval did not answer. */
const foundNow = (approved: Approved, fresh: ImportedQuestion) =>
  fresh.reasons.filter(
    (reason) =>
      !ANSWER_DISPUTES.has(reason) ||
      (CONTRADICTIONS.has(reason) && approved.lastRead?.reasons.includes(reason) !== true),
  );

const dispute = (approved: Approved, fresh: ImportedQuestion) =>
  newlyDisputed(approved, fresh) ? ['ai_disagrees'] : [];

/** The reasons of a kept question: its own, and what this reading found that the last did not. */
export function reasonsCarried(approved: Approved, fresh: ImportedQuestion): string[] {
  const before = new Set(approved.lastRead?.reasons ?? []);
  const found = foundNow(approved, fresh).filter((reason) => !before.has(reason));
  // Gaps the approved answer fills; a doubt about the file stays until the user settles it.
  const own = approved.reasons.filter((r) => r !== 'no_answer' && r !== 'ai_suggested');
  return [...new Set([...own, ...found, ...dispute(approved, fresh)])];
}

/** The reasons of an approved answer on this reading's own text, with a dispute still open. */
export function reasonsRead(approved: Approved, fresh: ImportedQuestion): string[] {
  const open = approved.reasons.filter((reason) => reason === 'ai_disagrees');
  return [...new Set([...foundNow(approved, fresh), ...open, ...dispute(approved, fresh)])];
}
