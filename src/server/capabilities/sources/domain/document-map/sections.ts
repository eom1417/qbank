import type {
  DocumentMap,
  MappedPage,
  MapStrategy,
} from '../../../../../contracts/document-map.js';

// B (DEC-49): a map's sections and unplaced pages, the same for every strategy.

type Section = DocumentMap['sections'][number];

/** Kinds a section of questions runs through: a blank or notes page does not end it. */
const QUIET = new Set(['blank', 'notes']);

/** Whether the page goes on the open section: its kind, or a quiet page right after it. */
const continues = (open: Section | undefined, page: MappedPage): open is Section =>
  open !== undefined &&
  (open.kind === page.kind || (QUIET.has(page.kind) && open.to === page.page - 1));

/** A questions page whose numbers go back below the last ones: a new chapter's numbering. */
const restartsAt = (page: MappedPage, lastNumber: number | null) =>
  page.kind === 'questions' &&
  page.numbers !== null &&
  lastNumber !== null &&
  page.numbers.first < lastNumber;

/** Consecutive pages of one kind; a questions section restarts when its numbers go back. */
export function sectionsOf(pages: readonly MappedPage[]): Section[] {
  const sections: Section[] = [];
  let lastNumber: number | null = null;
  for (const page of pages) {
    const open = sections.at(-1);
    if (continues(open, page) && !restartsAt(page, lastNumber)) open.to = page.page;
    else
      sections.push({
        kind: page.kind,
        from: page.page,
        to: page.page,
        restarts: restartsAt(page, lastNumber),
      });
    if (page.kind === 'questions' && page.numbers) lastNumber = page.numbers.last;
  }
  return sections;
}

/** Pages the map cannot place: listed for the report, never dropped. */
export function unmappedOf(pages: readonly MappedPage[]): DocumentMap['unmapped'] {
  return pages.flatMap((page): DocumentMap['unmapped'] => {
    if (page.kind === 'unknown')
      return [{ page: page.page, reason: page.reading === 'none' ? 'no_text' : 'unknown_shape' }];
    return [];
  });
}

/** The whole map from its pages: sections and unplaced pages derived the same way always. */
export const mapOf = (
  strategy: MapStrategy,
  pages: MappedPage[],
  extra: { sampled: number[]; contradictions: number[] },
): DocumentMap => ({
  strategy,
  pages,
  sections: sectionsOf(pages),
  unmapped: [
    ...unmappedOf(pages),
    ...extra.contradictions.map((page) => ({ page, reason: 'contradiction' as const })),
  ],
  sampled: extra.sampled,
});
