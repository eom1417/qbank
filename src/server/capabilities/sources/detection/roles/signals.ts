import {
  inlineAnswer,
  isDoubtfulKey,
  isKeyHeading,
  keyEntries,
  explanationStart,
} from '../../domain/key-lines.js';
import type { KeyEntry } from '../../domain/key-lines.js';
import {
  circledLabel,
  optionLabel,
  questionLabel,
  type OptionLabel,
  type QuestionLabel,
} from '../../domain/labels.js';
import { isTagLine } from '../../domain/pipeline/tags.js';
import { isSectionLine } from '../../domain/questions.js';
import { dropRunningLines } from '../../domain/running-lines.js';
import type { FileLines, Line } from '../contract.js';
import { noGuide, type GuideAt } from '../../domain/document-map/guide.js';
import { firstWordGap, toTextLine, type Measure } from './geometry.js';

// M39 step 3: what each line says on its own, before its place in the file decides its role.

export interface Signals {
  filler: boolean;
  note: boolean;
  tag: boolean;
  heading: boolean;
  keyHeading: boolean;
  entries: KeyEntry[] | null;
  answer: string[] | null;
  doubtful: boolean;
  explanation: boolean;
  label: QuestionLabel | null;
  /** A printed "Question: N" the map says names the question just read (DEC-54), or null. */
  ref: number | null;
  option: OptionLabel | null;
  /** The text after a circled letter OCR read as a symbol ("@)Tricuspid"), or null. */
  circled: string | null;
  /** A table row's first cell: one letter alone, a cell gap after it (as A, B, C…). */
  rowLetter: string | null;
  /** A capital letter alone or with a comma before more words ("B Call…", "E, Give…"). */
  looseLetter: string | null;
}

/** "Chapter 3", "Section B", "الفصل الثاني": a heading in any book. */
const HEADING_WORD = /^(?:chapter|section|unit|الفصل|الباب|الوحدة)\s+\S+(?:\s+\S+){0,6}$/i;

/** A section title is a few words, set at least this much taller than the file's lines (M51). */
const TITLE_WORDS = 4;
const TITLE_SCALE = 1.4;

/**
 * A short line printed large, with no sentence's end, right before a question's label: the title
 * of the section that question opens ("March" in a book set out by month), never more of the
 * explanation above it.
 */
function sectionTitle(file: FileLines, line: Line, next: Signals | undefined): boolean {
  const text = line.text.trim();
  return (
    !!next?.label &&
    line.box.y1 - line.box.y0 >= file.layout.lineHeight * TITLE_SCALE &&
    text.split(/\s+/).length <= TITLE_WORDS &&
    !/[.?!:;,؟]$/.test(text)
  );
}

/** A line that carries no question, option or answer label of its own: only such can be a title. */
const unlabelled = (own: Signals) =>
  !own.label && !own.option && !own.answer && !own.rowLetter && !own.looseLetter && !own.circled;

/** Running headers, footers and page numbers, by the page-reading rule. */
function fillerIds(file: FileLines): Set<number> {
  const heights = new Map(file.pages.map((page) => [page.page, page.height]));
  const text = file.lines.map(toTextLine);
  const kept = new Set(dropRunningLines(text, heights));
  const running = (index: number) => !kept.has(text[index] as (typeof text)[number]);
  return new Set(
    file.lines.flatMap((line, index) => (line.furniture || running(index) ? [index] : [])),
  );
}

/** A cell separator may be compact, but exceeds the row's ordinary spaces. */
function rowGap(line: Line, measure: Measure): number {
  const gaps = line.words
    .slice(2)
    .flatMap((word, index) => {
      const previous = line.words[index + 1];
      if (!previous) return [];
      const gap = line.rtl ? previous.box.x0 - word.box.x1 : word.box.x0 - previous.box.x1;
      return gap > 0 ? [gap] : [];
    })
    .sort((a, b) => a - b);
  const ordinary = gaps[Math.floor(gaps.length / 2)];
  return ordinary === undefined ? measure.cell : Math.min(measure.cell, ordinary * 2);
}

function rowLetter(line: Line, measure: Measure): string | null {
  const first = line.words[0]?.text ?? '';
  if (!/^[A-Ja-j]$/.test(first) || firstWordGap(line) < rowGap(line, measure)) return null;
  return first.toUpperCase();
}

/** A question label; no question is numbered 0 ("Q0)" is OCR noise). */
function questionNumber(text: string): QuestionLabel | null {
  const label = questionLabel(text);
  return label && label.number > 0 ? label : null;
}

function looseLetter(line: Line): string | null {
  const [first, second] = line.words;
  const letter = /^([A-J])[,;:]?$/.exec(first?.text ?? '')?.[1];
  return letter && second ? letter : null;
}

/** No letter and no digit: a stray bracket, comma or rule carries no words of the text. */
const wordless = (text: string) => !/[\p{L}\p{N}]/u.test(text);

function signalOf(line: Line, measure: Measure, filler: boolean): Signals {
  const text = line.text.trim();
  return {
    filler: filler || wordless(text),
    note: line.deviceNote,
    tag: isTagLine(text),
    heading: isSectionLine(text) || HEADING_WORD.test(text),
    keyHeading: isKeyHeading(text),
    entries: keyEntries(text),
    answer: inlineAnswer(text),
    doubtful: isDoubtfulKey(text),
    explanation: explanationStart(text) !== null,
    label: questionNumber(text),
    ref: null,
    option: optionLabel(text),
    circled: circledLabel(text),
    rowLetter: rowLetter(line, measure),
    looseLetter: looseLetter(line),
  };
}

/**
 * A label as the map's section reads it (DEC-54 §4): in a section of printed labels a bare number
 * is text (a list); in an unnumbered section a printed "Question: N" names the question before;
 * in an answer section that answers a mapped chapter, a numbered line is an answer, never a label.
 */
function guided(signals: Signals, line: Line, guide: GuideAt): Signals {
  const at = guide(line.page);
  const label = signals.label;
  if (!label || !at) return signals;
  if (at.answersFor !== null) return { ...signals, label: null };
  const pattern = at.pattern;
  if (!pattern) return signals;
  if (!label.prefixed && pattern.questionStart === 'prefixed') return { ...signals, label: null };
  const refers = pattern.questionStart === 'unnumbered' && pattern.questionRef === 'after_options';
  return refers && label.prefixed ? { ...signals, label: null, ref: label.number } : signals;
}

export function signalsOf(file: FileLines, measure: Measure, guide: GuideAt = noGuide): Signals[] {
  const filler = fillerIds(file);
  const signals = file.lines.map((line) =>
    guided(signalOf(line, measure, filler.has(line.id)), line, guide),
  );
  return signals.map((own, at) => {
    const line = file.lines[at];
    const title = unlabelled(own) && line && sectionTitle(file, line, signals[at + 1]);
    return title ? { ...own, heading: true } : own;
  });
}
