// M39 step 6, A1: one region's answer as a proposal: the roles it gives and its spelling fixes.
// A proposal may only point at what the page prints. It is never applied line by line: the
// region is taken or left as a whole (./accept-candidate.ts).
import { answerOpening, inlineAnswer } from '../../domain/key-lines.js';
import { answerLetter, optionLabel, questionLabel } from '../../domain/labels.js';
import type { LineAnswer, RolesOutput } from '../../domain/pipeline/lessons/roles.js';
import { isLineRole } from '../../domain/pipeline/lessons/roles.js';
import type { FileLines, LineRole } from '../contract.js';
import { isSpellingFix } from './closeness.js';

/** How sure a role the model gave is. */
const MODEL_CONFIDENCE = 0.9;

/** Why a region's proposal was left out; the rules' reading of its lines stands. */
export type Rejection =
  /** It names a line it was not shown. */
  | 'unknown_line'
  /** It gives one line twice. */
  | 'repeated_line'
  /** It names an answer, letter or number the line does not print, or drops a printed answer. */
  | 'not_as_printed'
  /** Another region's proposal reads one of its lines differently. */
  | 'contradicted'
  /** A printed answer would leave its options, or one more would belong to no question. */
  | 'answer_unlinked'
  /** Words of a question, its options, case or explanation would belong to nothing. */
  | 'words_lost'
  /** A new question would have neither two options nor a printed answer. */
  | 'fragment'
  /** A picture would leave its question. */
  | 'picture_moved'
  /** A sentence would be cut between the case and the stem. */
  | 'case_split'
  /** A question the rules had no doubt about would change. */
  | 'sure_question_changed';

export interface Proposal {
  /** The lines the model was shown. */
  region: number[];
  roles: LineRole[];
  corrections: Map<number, string>;
  rejection: Rejection | null;
}

const lettersOf = (letter: string | null) => (letter ?? '').toUpperCase().match(/[A-Z]/g) ?? [];
const sameLetters = (a: readonly string[], b: readonly string[]) =>
  [...a].sort().join() === [...b].sort().join();

function roleOf(answer: LineAnswer, text: string): LineRole | null {
  if (!isLineRole(answer.role)) return null;
  const role: LineRole = {
    line: answer.id,
    role: answer.role,
    confidence: MODEL_CONFIDENCE,
    byModel: true,
  };
  const letters = lettersOf(answer.letter);
  // A number the line does not print is inferred like any other, never the model's own.
  const printed = questionLabel(text)?.number;
  if (answer.role === 'label' && printed !== undefined) role.number = printed;
  if (answer.role === 'option' && letters.length === 1) role.letter = letters[0];
  if (answer.role === 'answer' && letters.length > 0) role.letters = letters;
  return role;
}

const printedAnswer = (text: string) => inlineAnswer(text) ?? answerOpening(text)?.letters ?? null;

/** The answer letters the rules read on a line, or that its own words print. */
const answerOn = (text: string, local: LineRole | undefined): string[] =>
  (local?.role === 'answer' ? local.letters : printedAnswer(text)) ?? [];

/** The label the model gives a line against the one printed on it, when there is one. */
const AS_PRINTED: Partial<Record<LineRole['role'], (answer: LineAnswer, text: string) => boolean>> =
  {
    option: (answer, text) => {
      const option = optionLabel(text);
      const letters = lettersOf(answer.letter);
      return !option || letters.length !== 1 || letters[0] === answerLetter(option.index);
    },
    label: (answer, text) => {
      const number = questionLabel(text)?.number;
      return number === undefined || answer.number === null || answer.number === number;
    },
  };

/** A line the rules read as a printed answer keeps that role: no proposal takes it away. */
function dropsAnswer(answer: LineAnswer, local: LineRole | undefined): boolean {
  const evidence = local?.role === 'key_table' || (local?.role === 'answer' && !!local.letters);
  return evidence && answer.role !== local?.role;
}

/** The model says what the line prints: no answer, letter or number of its own, none dropped. */
function asPrinted(answer: LineAnswer, text: string, local: LineRole | undefined): boolean {
  if (dropsAnswer(answer, local)) return false;
  if (!isLineRole(answer.role)) return true;
  if (answer.role !== 'answer') return AS_PRINTED[answer.role]?.(answer, text) ?? true;
  const letters = lettersOf(answer.letter);
  return letters.length === 0 || sameLetters(letters, answerOn(text, local));
}

function correctionOf(file: FileLines, answer: LineAnswer): string | null {
  const line = file.lines[answer.id];
  if (!line || line.source === 'text' || answer.text === null) return null;
  const text = answer.text.trim();
  if (text === line.text.trim() || !isSpellingFix(line.text, text)) return null;
  return text;
}

function rejectionOf(
  file: FileLines,
  region: readonly number[],
  local: ReadonlyMap<number, LineRole>,
  output: RolesOutput,
): Rejection | null {
  const ids = output.lines.map((answer) => answer.id);
  if (ids.some((id) => !region.includes(id))) return 'unknown_line';
  if (new Set(ids).size < ids.length) return 'repeated_line';
  const printed = output.lines.every((answer) =>
    asPrinted(answer, file.lines[answer.id]?.text ?? '', local.get(answer.id)),
  );
  return printed ? null : 'not_as_printed';
}

/** One region's answer as a proposal; a line it leaves out, or gives no known role, stays. */
export function proposalOf(
  file: FileLines,
  region: readonly number[],
  local: ReadonlyMap<number, LineRole>,
  output: RolesOutput,
): Proposal {
  const roles = output.lines.flatMap(
    (answer) => roleOf(answer, file.lines[answer.id]?.text ?? '') ?? [],
  );
  const corrections = new Map(
    output.lines.flatMap((answer): [number, string][] => {
      const text = correctionOf(file, answer);
      return text === null ? [] : [[answer.id, text]];
    }),
  );
  const rejection = rejectionOf(file, region, local, output);
  return { region: [...region], roles, corrections, rejection };
}
