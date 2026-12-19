import { z } from 'zod';

const Letter = z.string().regex(/^[A-J]$/);
const Offset = z.number().int().min(0).max(100_000);

/** Where a highlight sits: the stem, the shared case, one option by letter, or the explanation. */
export const HighlightField = z.string().regex(/^(stem|case|explanation|option:[A-J])$/);
export type HighlightField = z.infer<typeof HighlightField>;

/**
 * A learner's own highlight (STU-04): character offsets into one field's stored text, as the
 * item's question version has it. Never shared, never moved to another version.
 */
export const Highlight = z
  .object({ id: z.uuid(), field: HighlightField, start: Offset, end: Offset })
  .strict();
export type Highlight = z.infer<typeof Highlight>;

export const NewHighlightRequest = z
  .object({ field: HighlightField, start: Offset, end: Offset })
  .strict()
  .refine((h) => h.end > h.start, { message: 'end_before_start', path: ['end'] });
export type NewHighlightRequest = z.infer<typeof NewHighlightRequest>;

/** The item's highlights on the version it asks; another version's are never shown. */
export const HighlightsResponse = z
  .object({ version: z.number().int().nullable(), highlights: z.array(Highlight) })
  .strict();
export type HighlightsResponse = z.infer<typeof HighlightsResponse>;

/** The options struck out on an item, by letter (STU-05); the whole set each time. */
export const EliminatedRequest = z.object({ letters: z.array(Letter).max(10) }).strict();

/**
 * A Tutor session's question map (NAV-01): every position, whether it is answered and flagged
 * (the learner's own flag), and whether the answer was right once it was sent (Tutor shows it).
 */
export const SessionMapResponse = z
  .object({
    position: z.number().int(),
    items: z.array(
      z
        .object({
          position: z.number().int(),
          answered: z.boolean(),
          flagged: z.boolean(),
          correct: z.boolean().nullable(),
        })
        .strict(),
    ),
  })
  .strict();
export type SessionMapResponse = z.infer<typeof SessionMapResponse>;
