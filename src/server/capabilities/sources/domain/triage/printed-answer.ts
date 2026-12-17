import { explanationClaim, inlineAnswer } from '../key-lines.js';
import type { Reshaped } from './reshape.js';

// A1: the organizer may say the text itself gives the right option. That is the file's answer
// only when the rules find it there too: the words name a letter, and that letter labels the
// same option in the same text. Anything less is the AI's suggestion.

const plain = (text: string) => text.toLocaleLowerCase().replace(/\s+/g, ' ').trim();
const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The letter the text names as right: a claim ("the answer is C") or an answer line. */
function namedLetter(text: string): string | null {
  const claim = explanationClaim(text);
  if (claim) return claim;
  const lines = text.split('\n').map((line) => inlineAnswer(line));
  return lines.find((letters) => letters?.length === 1)?.[0] ?? null;
}

/** "C. Aspirin" (or "c)", "(c)") in the text, for this letter and these words. */
function labels(text: string, letter: string, option: string): boolean {
  const printed = escaped(plain(option));
  if (printed.length === 0) return false;
  const label = `(?:^|[\\s(])${letter.toLowerCase()}\\s?[.)]\\s?`;
  return new RegExp(`${label}${printed}(?:$|[\\s.,;)])`, 'u').test(plain(text));
}

/** Whether the question's own text gives, by the rules too, the option the organizer named. */
export function printedInText(improved: Reshaped, texts: readonly (string | null)[]): boolean {
  const option = improved.options.find((one) => one.letter === improved.printed);
  if (!option) return false;
  return texts.some((text) => {
    const letter = text ? namedLetter(text) : null;
    return text !== null && letter !== null && labels(text, letter, option.text);
  });
}
