import type { MappedPage, PageKind } from '../../../../../contracts/document-map.js';
import { splitColumns } from '../columns.js';
import type { Box, PageText } from '../page.js';
import { pageSignals, type PageSignals } from './survey-signals.js';

// DEC-54 §3.1–3.2: the pages as the survey saw them, before any detailed reading. Text pages are
// read from their own words; a scanned page from the OCR of the map's sample, or lent the kind
// of the nearest sampled page of its run. Nothing is sent anywhere.

/** What the survey gathered: text-layer words, pictures, scanned pages and the sample read. */
export interface Survey {
  pages: PageText[];
  pictures: ReadonlyMap<number, readonly Box[]>;
  /** Pages with no usable text layer (their words come from OCR). */
  scanned: ReadonlySet<number>;
  /** Scanned pages read by OCR for the map (their words are in `pages`). */
  sampled: ReadonlySet<number>;
}

/** Key lines on this many lines make a page of an answer key. */
const KEY_LINES = 3;
/** "12. B) …" openings on this many lines (and no options) make an answer section. */
const OPENINGS = 2;

/** The page's kind from its own signals; prose alone is notes (it carries on a section). */
export function kindOfSignals(signals: PageSignals, pictures: number): PageKind {
  if (signals.lines === 0) return pictures > 0 ? 'unknown' : 'blank';
  if (signals.keyHeading || signals.keyLines >= KEY_LINES) return 'answer_key';
  const options = Object.values(signals.options).reduce((n, c) => n + c, 0);
  if (signals.openings >= OPENINGS && options === 0) return 'explanations';
  const asks = signals.prefixed.length + signals.refs + options + signals.answers;
  if (asks > 0) return 'questions';
  return 'notes';
}

function readingOf(survey: Survey, page: PageText, pictures: number): MappedPage['reading'] {
  if (survey.scanned.has(page.page)) return 'ocr';
  if (page.words.length === 0) return pictures > 0 ? 'ocr' : 'none';
  return pictures > 0 ? 'mixed' : 'text';
}

/** Printed numbers that open questions: labels, or bare numbers in a book that prints no labels. */
const numbersOf = (signals: PageSignals, prefixedBook: boolean): MappedPage['numbers'] => {
  const numbers = prefixedBook ? signals.prefixed : signals.bare;
  const [first] = numbers;
  const last = numbers.at(-1);
  return first === undefined || last === undefined ? null : { first, last };
};

/** A scanned page not read for the map: the kind of the nearest page of its run that was. */
function lend(pages: MappedPage[], survey: Survey): MappedPage[] {
  return pages.map((page) => {
    if (!survey.scanned.has(page.page) || survey.sampled.has(page.page)) return page;
    const near = pages
      .filter((other) => survey.sampled.has(other.page))
      .filter((other) => runOf(survey, other.page) === runOf(survey, page.page))
      .sort((a, b) => Math.abs(a.page - page.page) - Math.abs(b.page - page.page))[0];
    return near ? { ...page, kind: near.kind, evidence: 'lent' } : { ...page, evidence: 'lent' };
  });
}

/** The first page of the run of consecutive scanned pages `page` is in. */
export function runOf(survey: Survey, page: number): number {
  let first = page;
  while (survey.scanned.has(first - 1)) first -= 1;
  return first;
}

/** Every page of the survey with what its own words say, and the signals behind it. */
export function localPages(survey: Survey): { pages: MappedPage[]; signals: PageSignals[] } {
  const signals = survey.pages.map((page) =>
    pageSignals(page, survey.pictures.get(page.page) ?? []),
  );
  const prefixedBook = signals.reduce((n, s) => n + s.prefixed.length, 0) >= 2;
  const pages = survey.pages.map((page, index): MappedPage => {
    const own = signals[index] as PageSignals;
    const pictures = survey.pictures.get(page.page)?.length ?? 0;
    return {
      page: page.page,
      kind: kindOfSignals(own, pictures),
      columns: Math.min(4, Math.max(1, splitColumns(page, page.words).length)),
      reading: readingOf(survey, page, pictures),
      numbers: numbersOf(own, prefixedBook),
      pictures,
      tables: 0,
      by: 'local',
      evidence: 'read',
    };
  });
  return { pages: lend(pages, survey), signals };
}
