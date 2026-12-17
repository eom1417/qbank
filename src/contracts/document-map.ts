import { z } from 'zod';

// B (DEC-49): the map of a document, the same contract whichever strategy made it. It is advisory:
// it guides and explains the reading, never drops what it cannot place (those pages are listed).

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
  })
  .strict();
export type MappedPage = z.infer<typeof MappedPage>;

/** Consecutive pages of one kind, with where the numbering starts again. */
export const MapSection = z
  .object({
    kind: PageKind,
    from: z.number().int().min(1),
    to: z.number().int().min(1),
    /** The section's numbering starts again below where the one before ended (a new chapter). */
    restarts: z.boolean(),
  })
  .strict();

export const Unmapped = z
  .object({
    page: z.number().int().min(1),
    reason: z.enum(['unknown_shape', 'no_text', 'contradiction', 'questions_unread']),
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
  })
  .strict();
export type MapSummary = z.infer<typeof MapSummary>;
