// M39 step 6: is an AI correction of an OCR line only a spelling fix? Close as a whole, and every
// word of it close to a word the OCR read (no new words of the model's own).

/** The most a corrected line may differ from the read one, as a share of its length. */
const LINE_DISTANCE = 0.3;
/** The most one corrected word may differ from the read word it fixes. */
const WORD_DISTANCE = 0.5;

/** Levenshtein distance, one row at a time. */
function editDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const swap = (row[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1);
      next.push(Math.min(swap, (row[j] ?? 0) + 1, (next[j - 1] ?? 0) + 1));
    }
    row = next;
  }
  return row[b.length] ?? 0;
}

/** 0 for equal texts, 1 for nothing in common. */
const distance = (a: string, b: string) => editDistance(a, b) / Math.max(1, a.length, b.length);

const wordsOf = (text: string) => text.toLowerCase().split(/\s+/).filter(Boolean);

/** Words a spelling fix may never change: a dose, a unit or a negation changes the question. */
const NEGATION =
  /^(?:not|no|never|none|nor|except|without|least|cannot|unlikely|لا|ليس|ليست|غير|إلا|بدون|ليسَ)$/;
const UNIT =
  /^(?:mg|mcg|µg|μg|ug|g|kg|ng|pg|ml|l|dl|mmol|mol|meq|iu|u|units?|mm|cm|m|mmhg|bpm|%|°c|°f|hrs?|h|min|mins|days?|weeks?|months?|years?)$/;
/** Signs that carry meaning: inequalities, ion charges, ranges, ratios, per, percent. */
const SIGNS = /[<>≤≥±+\-−–%/:=]/g;
/** An option's own letter at the start of its line: "A.", "b)", "(c)". */
const OPTION_LETTER = /^\s*\(?([a-z])[.)]\s/i;

/**
 * Whether a run of digits is a value (kept exactly) rather than a misread letter ("Wh1ch",
 * "1s"): more than one digit, or standing on its own or before a unit ("5", "5.", "2.5mg").
 */
function isValue(text: string, at: number, digits: string): boolean {
  if (digits.length > 1) return true;
  if (/\p{L}/u.test(text[at - 1] ?? ' ')) return false;
  const after = /^\p{L}+/u.exec(text.slice(at + digits.length))?.[0];
  return after === undefined || UNIT.test(after.toLowerCase());
}

const valuesOf = (text: string) =>
  [...text.matchAll(/\d+(?:[.,]\d+)*/g)]
    .filter((match) => isValue(text, match.index, match[0]))
    .map((match) => match[0]);

/** Negations and units, as whole words (a slash splits "g/dL"). */
const keptWords = (text: string) =>
  text
    .toLowerCase()
    .split(/[^\p{L}%°µμ]+/u)
    .filter((word) => NEGATION.test(word) || UNIT.test(word));

/**
 * What no spelling fix may change, in order: the option letter, every value, every meaningful
 * sign, every negation and unit.
 */
const facts = (text: string) =>
  [
    OPTION_LETTER.exec(text)?.[1]?.toLowerCase() ?? '',
    valuesOf(text).join(','),
    (text.match(SIGNS) ?? []).join(''),
    keptWords(text).join(','),
  ].join('|');

/** True when `corrected` fixes only the spelling (and case) of `original`. */
export function isSpellingFix(original: string, corrected: string): boolean {
  // A2: every number, unit and negation stays exactly as read.
  if (facts(original) !== facts(corrected)) return false;
  if (distance(original.trim(), corrected.trim()) > LINE_DISTANCE) return false;
  const read = wordsOf(original);
  if (Math.abs(read.length - wordsOf(corrected).length) > 1) return false;
  return wordsOf(corrected).every((word) =>
    read.some((old) => distance(old, word) <= WORD_DISTANCE),
  );
}
