import type { MappedPage, MapStrategy } from '../../../../../contracts/document-map.js';

// B (DEC-49): which pages the AI is shown. Never every page by default: the first page, each
// page where the layout changes, and (hybrid) the pages the local map could not place.

/** Pages shown at most: one contact sheet for hybrid, two for AI first. */
export const SAMPLE_CAP: Readonly<Record<Exclude<MapStrategy, 'local'>, number>> = {
  hybrid: 6,
  ai: 12,
};

/** What a page looks like before anything is read into it: how it was read and laid out. */
export const signatureOf = (page: MappedPage) =>
  [page.reading, page.columns, Math.min(page.pictures, 3), page.tables > 0].join('|');

const UNSURE = new Set(['unknown', 'mixed']);

/** Pages where the look changes from the page before (the first page included). */
function layoutChanges(pages: readonly MappedPage[]): number[] {
  return pages.flatMap((page, index) => {
    const before = pages[index - 1];
    return !before || signatureOf(before) !== signatureOf(page) ? [page.page] : [];
  });
}

/** Evenly spread pages over the document, to fill the sample up to its cap. */
function spread(pages: readonly MappedPage[], count: number): number[] {
  if (count <= 0 || pages.length === 0) return [];
  const step = pages.length / count;
  return Array.from({ length: count }, (_, k) => pages[Math.floor(k * step)]?.page ?? 0);
}

/**
 * The adaptive sample: hybrid asks only where the local map is unsure, and where the layout
 * changes; AI first asks at every change of layout, spread over the document up to its cap.
 */
export function samplePages(pages: readonly MappedPage[], strategy: MapStrategy): number[] {
  if (strategy === 'local') return [];
  const cap = SAMPLE_CAP[strategy];
  const unsure = pages.filter((page) => UNSURE.has(page.kind)).map((page) => page.page);
  const changes = layoutChanges(pages);
  const wanted =
    strategy === 'hybrid' ? [...unsure, ...changes.filter(() => unsure.length > 0)] : changes;
  const chosen = [...new Set(wanted)].slice(0, cap);
  const fill = strategy === 'ai' ? spread(pages, cap - chosen.length) : [];
  return [...new Set([...chosen, ...fill])].sort((a, b) => a - b).slice(0, cap);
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
