import { answerOpening, inlineAnswer, isKeyHeading, keyEntries } from '../key-lines.js';
import { optionLabel, questionLabel, type OptionSystem } from '../labels.js';
import { pageLines } from '../lines.js';
import type { Box, PageText } from '../page.js';

// DEC-54 §3.2: what a page's own words say of its structure, read line by line with the stateless
// label rules only. No role walk, no question is put together, nothing is checked here.

/** What one line says on its own. */
type LineSignal = 'prefixed' | 'bare' | 'ref' | 'option' | 'answer' | 'key' | 'opening' | 'text';

export interface PageSignals {
  page: number;
  lines: number;
  /** Printed "Question: N" labels that open a question, and bare "N." labels, by number. */
  prefixed: number[];
  bare: number[];
  /** A printed "Question: N" right after the options: it names the question just read. */
  refs: number;
  options: Partial<Record<OptionSystem, number>>;
  /** Options lettered A (or its system's first): one per question set. */
  firstOptions: number;
  answers: number;
  /** Lines of an answer key ("1-A 2-C"), and "12. B) …" openings of an answer section. */
  keyLines: number;
  openings: number;
  keyHeading: boolean;
  /** Question numbers an answer key or an answer section prints, in order. */
  answerNumbers: number[];
  /** Lines after a printed answer before the next label: its explanation. */
  afterAnswer: number;
  /** Pictures above a printed answer (the question's) and below it (the explanation's). */
  pictures: { inQuestion: number; inExplanation: number };
}

interface Said {
  kind: LineSignal;
  number?: number;
  system?: OptionSystem;
  numbers?: number[];
}

function signalOf(text: string): Said {
  // A whole line of key entries ("1. B", "1-A 2-C") is a key line, never a question's number.
  const entries = keyEntries(text) ?? [];
  if (isKeyHeading(text) || entries.length > 0)
    return { kind: 'key', numbers: entries.map((entry) => entry.number) };
  const label = questionLabel(text);
  if (label && label.number > 0)
    return { kind: label.prefixed ? 'prefixed' : 'bare', number: label.number };
  if (inlineAnswer(text)) return { kind: 'answer' };
  const option = optionLabel(text);
  if (option) return { kind: 'option', system: option.system, number: option.index };
  const opening = answerOpening(text);
  return opening ? { kind: 'opening', numbers: [opening.number] } : { kind: 'text' };
}

const empty = (page: number, lines: number): PageSignals => ({
  page,
  lines,
  prefixed: [],
  bare: [],
  refs: 0,
  options: {},
  firstOptions: 0,
  answers: 0,
  keyLines: 0,
  openings: 0,
  keyHeading: false,
  answerNumbers: [],
  afterAnswer: 0,
  pictures: { inQuestion: 0, inExplanation: 0 },
});

type Read = Said & { y: number };

/** A prefixed label read right after options and before an answer is a reference (PREP-style). */
const isRef = (read: readonly Read[], index: number) =>
  read[index - 1]?.kind === 'option' &&
  read.slice(index + 1, index + 3).some((next) => next.kind === 'answer');

/** Lines of these kinds are only counted. */
const COUNTED: Partial<Record<string, 'answers' | 'keyLines' | 'openings'>> = {
  answer: 'answers',
  key: 'keyLines',
  opening: 'openings',
};

/** A numbered line: a label (or a reference to one), or an option. */
function countNumbered(signals: PageSignals, read: readonly Read[], index: number, line: Read) {
  const number = line.number ?? 0;
  if (line.kind === 'prefixed' && isRef(read, index)) signals.refs += 1;
  else if (line.kind === 'prefixed') signals.prefixed.push(number);
  if (line.kind === 'bare') signals.bare.push(number);
  if (line.kind === 'option' && line.system) countOption(signals, line.system, number);
}

function countOption(signals: PageSignals, system: OptionSystem, number: number) {
  signals.options[system] = (signals.options[system] ?? 0) + 1;
  if (number === 0) signals.firstOptions += 1;
}

function count(signals: PageSignals, read: readonly Read[], index: number, open: boolean) {
  const line = read[index];
  if (!line) return open;
  countNumbered(signals, read, index, line);
  const counted = COUNTED[line.kind];
  if (counted) signals[counted] += 1;
  signals.answerNumbers.push(...(line.numbers ?? []));
  if (open && line.kind === 'text') signals.afterAnswer += 1;
  if (line.kind === 'answer') return true;
  return open && !['prefixed', 'bare', 'option'].includes(line.kind);
}

/** Pictures on the page, each by whether a printed answer is above it on the page. */
function placePictures(signals: PageSignals, read: readonly Read[], pictures: readonly Box[]) {
  for (const box of pictures) {
    const above = read.filter((line) => line.y <= box.y0);
    const answered = above.findLastIndex((line) => line.kind === 'answer');
    const labelled = above.findLastIndex(
      (line) => line.kind === 'prefixed' || line.kind === 'bare',
    );
    if (answered > labelled && answered >= 0) signals.pictures.inExplanation += 1;
    else signals.pictures.inQuestion += 1;
  }
}

/** The page's structure signals from its own text, and where its pictures sit. */
export function pageSignals(page: PageText, pictures: readonly Box[] = []): PageSignals {
  const lines = pageLines(page, null);
  const read = lines.map((line) => ({ ...signalOf(line.text.trim()), y: line.box.y0 }));
  const signals = empty(page.page, lines.length);
  if (read.some((line) => line.kind === 'key') && lines.some((l) => isKeyHeading(l.text.trim())))
    signals.keyHeading = true;
  read.reduce((open, _line, index) => count(signals, read, index, open), false);
  placePictures(signals, read, pictures);
  return signals;
}
