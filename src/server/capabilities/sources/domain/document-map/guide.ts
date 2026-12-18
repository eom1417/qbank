import type {
  DocumentMap,
  MappedPage,
  MapSection,
  PageKind,
  SectionPattern,
} from '../../../../../contracts/document-map.js';

// DEC-54 §4: what the map says of one page, for the stages it directs (reading, roles, linking,
// checks). No map, or a section with no settled pattern, guides nothing: the generic rules read it.

export interface Guide {
  kind: PageKind;
  /** The section's settled pattern; null leaves the page to the generic rules. */
  pattern: SectionPattern | null;
  chapter: number;
  /** An answer section's answered chapter. */
  answersFor: number | null;
  /** The section's printed numbers run on with no gap: no question can hide in a picture. */
  complete: boolean;
  reading: MappedPage['reading'];
  section: MapSection;
}

export type GuideAt = (page: number) => Guide | null;

export const noGuide: GuideAt = () => null;

/** Numbered pages of a section whose numbers follow on page after page. */
function followsOn(pages: readonly MappedPage[], section: MapSection): boolean {
  const numbered = pages.filter(
    (page) => page.page >= section.from && page.page <= section.to && page.numbers,
  );
  return numbered.every((page, index) => {
    const before = numbered[index - 1]?.numbers;
    return !before || !page.numbers || page.numbers.first === before.last + 1;
  });
}

/** The map as a page lookup; every page of a section shares its guide. */
export function guideOf(map: DocumentMap | null | undefined): GuideAt {
  if (!map) return noGuide;
  const byPage = new Map<number, Guide>();
  for (const section of map.sections) {
    const complete = section.pattern !== null && followsOn(map.pages, section);
    for (const page of map.pages.filter((p) => p.page >= section.from && p.page <= section.to))
      byPage.set(page.page, {
        kind: section.kind,
        pattern: section.pattern,
        chapter: section.chapter,
        answersFor: section.answersFor,
        complete,
        reading: page.reading,
        section,
      });
  }
  return (page) => byPage.get(page) ?? null;
}

/**
 * Whether a page's pictures are read for words (DEC-54 §4–5): not on a page read from its text
 * layer alone in a settled section whose numbering has no gap (they are figures, kept as
 * pictures); always on a scanned or mixed page, where a picture may hold the book's own text.
 */
export const readsPictures =
  (guide: GuideAt) =>
  (page: number): boolean => {
    const at = guide(page);
    return !(at?.pattern && at.complete && at.reading === 'text');
  };
