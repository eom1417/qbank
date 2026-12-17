import type { MappedPage, MapStrategy, PageKind } from '../../../../../contracts/document-map.js';
import { signatureOf } from './sampling.js';

// B (DEC-49): the AI's kinds merged into the local map. A clear local reading is never overruled:
// where the AI saw otherwise, both stand and the page is listed as a contradiction.

const UNPLACED: ReadonlySet<PageKind> = new Set(['unknown', 'mixed']);

/** Pages whose clear local kind the AI saw otherwise: the local reading stays, both are said. */
export const contradictionsOf = (
  pages: readonly MappedPage[],
  kinds: ReadonlyMap<number, PageKind>,
) =>
  pages.flatMap((page) => {
    const ai = kinds.get(page.page);
    const clear = !UNPLACED.has(page.kind) && page.kind !== 'blank';
    return ai && clear && ai !== page.kind && !UNPLACED.has(ai) ? [page.page] : [];
  });

/**
 * The AI's kind where the local map could not place a page; AI First also lends a sampled
 * page's kind to unplaced pages that look the same.
 */
export function mergedPages(
  pages: readonly MappedPage[],
  kinds: ReadonlyMap<number, PageKind>,
  strategy: MapStrategy,
) {
  const lent = new Map<string, PageKind>();
  for (const page of pages) {
    const ai = kinds.get(page.page);
    // Only a kind the map takes is lent: never one the local reading contradicts.
    const taken = ai && (UNPLACED.has(page.kind) || ai === page.kind);
    if (taken && strategy === 'ai') lent.set(signatureOf(page), ai);
  }
  return pages.map((page): MappedPage => {
    if (!UNPLACED.has(page.kind)) return page;
    const ai = kinds.get(page.page) ?? lent.get(signatureOf(page));
    return ai ? { ...page, kind: ai, by: 'ai' } : page;
  });
}
