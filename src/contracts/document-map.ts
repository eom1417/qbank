import { z } from 'zod';

// DEC-54: the map of a document, made first and the same contract whichever strategy made it. A
// section's pattern directs reading, detection and linking; a section with no settled pattern is
// read by the generic rules and listed. Nothing is dropped for being unplaced.

/** What a page mostly holds. */
export const PageKind = z.enum([
  'questions',
  'answer_key',
  'explanations',
  'cases',
  'cover',
  'contents',
  'notes',
  'blank',
  'mixed',
  'unknown',
]);
export type PageKind = z.infer<typeof PageKind>;

/** How a document map is made: on this server only, then AI where unsure, or AI first. */
export const MapStrategy = z.enum(['local', 'hybrid', 'ai']);
export type MapStrategy = z.infer<typeof MapStrategy>;

export const MappedPage = z
  .object({
    page: z.number().int().min(1),
    kind: PageKind,
    /** Columns of text read on the page. */
    columns: z.number().int().min(1).max(4),
    /** Where its words came from. */
    reading: z.enum(['text', 'ocr', 'mixed', 'none']),
    /** Question numbers printed on it, first and last; null when it prints none. */
    numbers: z.object({ first: z.number().int(), last: z.number().int() }).strict().nullable(),
    pictures: z.number().int().min(0),
    tables: z.number().int().min(0),
    /** Who decided the kind: the local reading or the AI on a sampled page. */
    by: z.enum(['local', 'ai']),
    /** Its words were read for the map, or its kind was lent from a page of the same look. */
    evidence: z.enum(['read', 'lent']),
  })
  .strict();
export type MappedPage = z.infer<typeof MappedPage>;

/**
 * How one section prints its questions (DEC-54 §3.4): only what the detector and linker need.
 * `questionRef: after_options` is a printed "Question: N" naming the question just read.
 */
export const SectionPattern = z
  .object({
    questionStart: z.enum(['prefixed', 'bare_number', 'unnumbered']),
    questionRef: z.enum(['none', 'after_options']),
    options: z.enum(['latin', 'lower', 'arabic', 'digits']),
    answer: z.enum(['inline', 'key_table', 'answer_section', 'none']),
    explanation: z.enum(['after_answer', 'answer_section', 'none']),
    media: z.enum(['in_question', 'in_explanation', 'both', 'none']),
  })
  .strict();
export type SectionPattern = z.infer<typeof SectionPattern>;

/** Consecutive pages of one kind, with where the numbering starts again. */
export const MapSection = z
  .object({
    kind: PageKind,
    from: z.number().int().min(1),
    to: z.number().int().min(1),
    /** The section's numbering starts again below where the one before ended (a new chapter). */
    restarts: z.boolean(),
    /** Counts up at each restart: with the number and its occurrence, a question's identity. */
    chapter: z.number().int().min(1),
    numbers: z.object({ first: z.number().int(), last: z.number().int() }).strict().nullable(),
    /** How its questions are printed; null when unsettled (the generic rules read it). */
    pattern: SectionPattern.nullable(),
    /** An answer section: the chapter whose questions it answers; null when not settled. */
    answersFor: z.number().int().nullable(),
  })
  .strict();
export type MapSection = z.infer<typeof MapSection>;

const Unmapped = z
  .object({
    page: z.number().int().min(1),
    reason: z.enum([
      'unknown_shape',
      'no_text',
      'contradiction',
      'questions_unread',
      /** A section of questions whose pattern no evidence settled: read by the generic rules. */
      'pattern_unresolved',
    ]),
  })
  .strict();

export const DocumentMap = z
  .object({
    strategy: MapStrategy,
    pages: z.array(MappedPage),
    sections: z.array(MapSection),
    /** Pages the map could not place, or where evidence contradicts it: never dropped silently. */
    unmapped: z.array(Unmapped),
    /** Pages the AI was shown (adaptive sample); empty for a local map. */
    sampled: z.array(z.number().int().min(1)),
  })
  .strict();
export type DocumentMap = z.infer<typeof DocumentMap>;

/** What an import's report says of its map: how it was made, its kinds, what it could not place. */
export const MapSummary = z
  .object({
    strategy: MapStrategy,
    kinds: z.array(z.object({ kind: PageKind, pages: z.number().int() }).strict()),
    sections: z.number().int(),
    /** Sections whose numbering starts again (chapters). */
    restarts: z.number().int(),
    unmapped: z.array(Unmapped),
    /** Pages the AI was shown. */
    sampled: z.number().int(),
    /** Sections of questions whose pattern was settled, and those read by the generic rules. */
    patterned: z.number().int().default(0),
    unresolved: z.number().int().default(0),
  })
  .strict();
export type MapSummary = z.infer<typeof MapSummary>;
