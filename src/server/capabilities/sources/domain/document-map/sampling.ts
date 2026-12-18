import type { MappedPage } from '../../../../../contracts/document-map.js';

// DEC-54 §3: which pages the map reads or shows. Never every page: a scanned run is sampled at
// its beginning, middle and end; the AI sees the ends, each change of layout and answer pages.

/** What a page looks like before anything is read into it: how it was read and laid out. */
export const signatureOf = (page: MappedPage) =>
  [page.reading, page.columns, Math.min(page.pictures, 3), page.tables > 0].join('|');

/** Pages where the look changes from the page before (the first page included). */
function layoutChanges(pages: readonly MappedPage[]): number[] {
  return pages.flatMap((page, index) => {
    const before = pages[index - 1];
    return !before || signatureOf(before) !== signatureOf(page) ? [page.page] : [];
  });
}

/** Neighbours of contradicted pages not yet shown: the sample grows where evidence disagrees. */
export function expandSample(
  pages: readonly MappedPage[],
  shown: readonly number[],
  contradicted: readonly number[],
  room: number,
): number[] {
  const known = new Set(pages.map((page) => page.page));
  const asked = new Set(shown);
  const near = contradicted.flatMap((page) => [page - 1, page + 1]);
  return [...new Set(near)].filter((page) => known.has(page) && !asked.has(page)).slice(0, room);
}

/** Scanned pages read by OCR for a local map at most: representative, never the whole book. */
const SCAN_SAMPLE_CAP = 24;

/** Runs of consecutive pages, in order. */
function runsOf(pages: readonly number[]): number[][] {
  const runs: number[][] = [];
  for (const page of [...pages].sort((a, b) => a - b)) {
    const run = runs.at(-1);
    if (run && run.at(-1) === page - 1) run.push(page);
    else runs.push([page]);
  }
  return runs;
}

/** The first, middle and last page of each run of scanned pages: beginning, middle and end. */
export function scanSample(scanned: Iterable<number>): number[] {
  const picks = runsOf([...scanned]).flatMap((run) => [
    run[0] ?? 0,
    run[Math.floor(run.length / 2)] ?? 0,
    run.at(-1) ?? 0,
  ]);
  return [...new Set(picks)].slice(0, SCAN_SAMPLE_CAP);
}

/**
 * Where two sampled pages of one run disagree on their kind, the page between them is read too:
 * the sample grows only where the evidence differs, within the cap.
 */
export function scanExpansion(
  scanned: Iterable<number>,
  kinds: ReadonlyMap<number, string>,
  room = SCAN_SAMPLE_CAP - kinds.size,
): number[] {
  const more = runsOf([...scanned]).flatMap((run) => {
    const read = run.filter((page) => kinds.has(page));
    return read.slice(1).flatMap((page, index) => {
      const before = read[index] ?? page;
      const middle = Math.floor((before + page) / 2);
      const differ = kinds.get(before) !== kinds.get(page);
      return differ && middle !== before && !kinds.has(middle) ? [middle] : [];
    });
  });
  return more.slice(0, Math.max(0, room));
}

/**
 * The AI's first sample (DEC-54 §3.3): the first, middle and last pages, each change of layout,
 * and pages that may be a separate answer section; the smallest set, within `cap`.
 */
export function aiSample(pages: readonly MappedPage[], cap: number): number[] {
  const at = (index: number) => pages[index]?.page ?? 0;
  const ends = [at(0), at(Math.floor(pages.length / 2)), at(pages.length - 1)];
  const answers = pages.filter((p) => p.kind === 'answer_key' || p.kind === 'explanations');
  const wanted = [...ends, ...answers.map((p) => p.page).slice(0, 2), ...layoutChanges(pages)];
  return [...new Set(wanted.filter((page) => page > 0))].slice(0, cap).sort((a, b) => a - b);
}
