// A1: what a reading of the file holds, compared before and after a region's proposal: each
// question by its options, its printed answer, its words and its pictures. Structure
// decides, never how sure the model says it is.
import type { Doubt, DraftQuestion, FileLines, LineRole } from '../contract.js';
import { allLines } from '../checks/question-lines.js';
import type { Rejection } from './accept.js';

/** One reading of the file: its roles, the questions they make and the doubts left. */
export interface Reading {
  roles: LineRole[];
  questions: DraftQuestion[];
  doubts: Doubt[];
}

const body = (q: DraftQuestion): number[] => [
  ...q.caseLines,
  ...(q.labelLine === null ? [] : [q.labelLine]),
  ...q.stem,
];

const optionLines = (q: DraftQuestion): number[] => q.options.flatMap((option) => option.lines);

const subset = (small: readonly number[], large: readonly number[]) => {
  const inside = new Set(large);
  return small.every((id) => inside.has(id));
};

/** The same question in another reading: the one that holds its options, or its words. */
function sameIn(reading: Reading, q: DraftQuestion): DraftQuestion | undefined {
  return q.options.length > 0
    ? reading.questions.find((other) => subset(optionLines(q), optionLines(other)))
    : reading.questions.find((other) => subset(body(q), allLines(other)));
}

/** Where each letter of a question's answer points: the line its option starts on. */
const answerTo = (q: DraftQuestion) =>
  (q.answer?.letters ?? []).map(
    (letter) => q.options.find((option) => option.letter === letter)?.lines[0],
  );

/** The answer is printed in the file, not told from a mark or a lone option. */
const isPrinted = (q: DraftQuestion) =>
  q.answer?.from === 'inline' || q.answer?.from === 'key_table';

const unowned = (reading: Reading) =>
  reading.doubts.filter((doubt) => doubt.check === 'answer_unowned').length;

/** A printed answer left its question, or points at another option there. */
function answerUnlinked(before: Reading, after: Reading): boolean {
  if (unowned(after) > unowned(before)) return true;
  return before.questions.some((q) => {
    if (!isPrinted(q) || q.options.length === 0) return false;
    const same = sameIn(after, q);
    if (!same) return false;
    const now = answerTo(same);
    const moved = answerTo(q).some((line, at) => line !== undefined && line !== now[at]);
    return moved || !subset(q.answer?.lines ?? [], same.answer?.lines ?? []);
  });
}

/**
 * Every question keeps its words, in its stem or its options, and stays a question of its own;
 * an explanation's lines stay in some question.
 */
function wordsLost(before: Reading, after: Reading): boolean {
  const owned = after.questions.flatMap(allLines);
  const found = new Set<DraftQuestion>();
  return before.questions.some((q) => {
    const same = sameIn(after, q);
    if (!same || found.has(same) || !subset(q.explanation, owned)) return true;
    found.add(same);
    return q.options.length > 0 && !subset(body(q), [...body(same), ...optionLines(same)]);
  });
}

/** A question the rules had not found is one only with options or a printed answer of its own. */
function fragment(before: Reading, after: Reading): boolean {
  const known = new Set(before.questions.map((q) => sameIn(after, q)));
  return after.questions.some((q) => !known.has(q) && q.options.length < 2 && !isPrinted(q));
}

/** A picture stays with its question, or goes to one the rules had not found. */
function pictureMoved(before: Reading, after: Reading): boolean {
  const known = new Set(before.questions.map((q) => sameIn(after, q)));
  return before.questions.some((q) =>
    q.pictures.some((picture) => {
      const owner = after.questions.find((other) =>
        other.pictures.some((one) => one.unitId === picture.unitId),
      );
      return !owner || (owner !== sameIn(after, q) && known.has(owner));
    }),
  );
}

/** The case ends in the middle of a sentence the stem goes on with. */
function caseSplit(file: FileLines, reading: Reading): boolean {
  return reading.questions.some((q) => {
    const end = file.lines[q.caseLines.at(-1) ?? -1]?.text ?? '';
    const start = file.lines[q.stem[0] ?? -1]?.text ?? '';
    return end !== '' && /^\p{Ll}/u.test(start) && !/[.?!:؟]\s*$/.test(end);
  });
}

/** The questions a doubt holds. */
const doubted = (reading: Reading) =>
  new Set(
    reading.doubts
      .filter((doubt) => doubt.question !== null && !doubt.harmless)
      .map((doubt) => reading.questions[doubt.question ?? -1]),
  );

/** A question the rules had no doubt about is not the AI's to change: its words stay exact. */
function sureChanged(before: Reading, after: Reading): boolean {
  const [was, now] = [doubted(before), doubted(after)];
  const words = (q: DraftQuestion) =>
    JSON.stringify([body(q), q.options.map(({ letter, lines }) => [letter, lines])]);
  return before.questions
    .filter((q) => !was.has(q))
    .some((q) => {
      const same = sameIn(after, q);
      return !same || now.has(same) || words(q) !== words(same);
    });
}

/** What a reading would lose or get wrong against the one before it; null when nothing. */
export function harmOf(file: FileLines, before: Reading, after: Reading): Rejection | null {
  if (answerUnlinked(before, after)) return 'answer_unlinked';
  if (wordsLost(before, after)) return 'words_lost';
  if (fragment(before, after)) return 'fragment';
  if (pictureMoved(before, after)) return 'picture_moved';
  if (caseSplit(file, after) && !caseSplit(file, before)) return 'case_split';
  return sureChanged(before, after) ? 'sure_question_changed' : null;
}
