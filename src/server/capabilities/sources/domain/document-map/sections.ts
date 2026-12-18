import type {
  DocumentMap,
  MappedPage,
  MapSection,
  MapStrategy,
  SectionPattern,
} from '../../../../../contracts/document-map.js';

// DEC-54 §3.4: a map's sections, chapters and unplaced pages, the same for every strategy. A
// section of questions carries its pattern (or null); an answer section the chapter it answers.

/** A section before its chapter, numbers, pattern and answered chapter are known. */
export type BareSection = Pick<MapSection, 'kind' | 'from' | 'to' | 'restarts'>;

/** Kinds a section runs through: a blank or notes page does not end it. */
const QUIET = new Set(['blank', 'notes']);
const ANSWERS = new Set(['answer_key', 'explanations']);

/** Whether the page goes on the open section: its kind, or a quiet page right after it. */
const continues = (open: BareSection | undefined, page: MappedPage): open is BareSection =>
  open !== undefined &&
  (open.kind === page.kind || (QUIET.has(page.kind) && open.to === page.page - 1));

/** A questions page whose numbers go back below the last ones: a new chapter's numbering. */
const restartsAt = (page: MappedPage, lastNumber: number | null) =>
  page.kind === 'questions' &&
  page.numbers !== null &&
  lastNumber !== null &&
  page.numbers.first < lastNumber;

/** Consecutive pages of one kind; a questions section restarts when its numbers go back. */
function sectionsOf(pages: readonly MappedPage[]): BareSection[] {
  const sections: BareSection[] = [];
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

function numbersIn(pages: readonly MappedPage[], section: BareSection): MapSection['numbers'] {
  const own = pages.filter((p) => p.page >= section.from && p.page <= section.to && p.numbers);
  const first = own[0]?.numbers?.first;
  const last = own.at(-1)?.numbers?.last;
  return first === undefined || last === undefined ? null : { first, last };
}

/** How the map tells a section's pattern, and an answer section's own printed numbers. */
export interface SectionEvidence {
  /** `next` is the section printed after it (an answer section, perhaps). */
  patternFor(section: BareSection, next: BareSection | undefined): SectionPattern | null;
  /** Whether an answer section's numbering starts again inside it (it answers several). */
  restartsWithin(section: BareSection): boolean;
}

const noEvidence: SectionEvidence = { patternFor: () => null, restartsWithin: () => true };

/** Chapters count sections of questions; an answer section answers the one just before it. */
function finished(pages: readonly MappedPage[], bare: BareSection[], evidence: SectionEvidence) {
  let chapter = 0;
  return bare.map((section, index): MapSection => {
    const questions = section.kind === 'questions';
    if (questions) chapter += 1;
    const answers = ANSWERS.has(section.kind) && chapter > 0;
    return {
      ...section,
      chapter: Math.max(chapter, 1),
      numbers: numbersIn(pages, section),
      pattern: questions ? evidence.patternFor(section, bare[index + 1]) : null,
      answersFor: answers && !evidence.restartsWithin(section) ? chapter : null,
    };
  });
}

/** Pages the map cannot place, and sections of questions read by the generic rules. */
function unmappedOf(pages: readonly MappedPage[], sections: readonly MapSection[]) {
  const pageGaps = pages.flatMap((page): DocumentMap['unmapped'] =>
    page.kind === 'unknown'
      ? [{ page: page.page, reason: page.reading === 'none' ? 'no_text' : 'unknown_shape' }]
      : [],
  );
  const unresolved = sections
    .filter((s) => s.kind === 'questions' && s.pattern === null)
    .map((s) => ({ page: s.from, reason: 'pattern_unresolved' as const }));
  return [...pageGaps, ...unresolved];
}

/** The whole map from its pages: sections and unplaced pages derived the same way always. */
export function mapOf(
  strategy: MapStrategy,
  pages: MappedPage[],
  extra: { sampled: number[]; contradictions: number[]; evidence?: SectionEvidence },
): DocumentMap {
  const sections = finished(pages, sectionsOf(pages), extra.evidence ?? noEvidence);
  return {
    strategy,
    pages,
    sections,
    unmapped: [
      ...unmappedOf(pages, sections),
      ...extra.contradictions.map((page) => ({ page, reason: 'contradiction' as const })),
    ],
    sampled: extra.sampled,
  };
}
