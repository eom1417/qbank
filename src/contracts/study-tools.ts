import { z } from 'zod';
import { MapCell } from './study.js';

const Letter = z.string().regex(/^[A-J]$/);
const Offset = z.number().int().min(0).max(100_000);

/** Where a highlight sits: the stem, the shared case, one option by letter, or the explanation. */
const HighlightField = z.string().regex(/^(stem|case|explanation|option:[A-J])$/);
type HighlightField = z.infer<typeof HighlightField>;

/** The four highlight colours (OD-5); yellow is the default and every older highlight's. */
export const HighlightColor = z.enum(['yellow', 'green', 'blue', 'pink']);

/**
 * A learner's own highlight (STU-04): character offsets into one field's stored text, as the
 * item's question version has it. Never shared, never moved to another version.
 */
export const Highlight = z
  .object({
    id: z.uuid(),
    field: HighlightField,
    start: Offset,
    end: Offset,
    color: HighlightColor,
  })
  .strict();
export type Highlight = z.infer<typeof Highlight>;

/**
 * A new highlight. The client may name its id, so a retried or late request finds the one
 * already made instead of adding a copy.
 */
export const NewHighlightRequest = z
  .object({
    id: z.uuid().optional(),
    field: HighlightField,
    start: Offset,
    end: Offset,
    color: HighlightColor.optional(),
  })
  .strict()
  .refine((h) => h.end > h.start, { message: 'end_before_start', path: ['end'] });
export type NewHighlightRequest = z.infer<typeof NewHighlightRequest>;

/** A change to one highlight: a new colour, or a new range in the same field (a cut). */
export const HighlightChangeRequest = z
  .object({ start: Offset.optional(), end: Offset.optional(), color: HighlightColor.optional() })
  .strict()
  .refine((c) => Object.keys(c).length > 0, { message: 'nothing_to_change' });
export type HighlightChangeRequest = z.infer<typeof HighlightChangeRequest>;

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
    items: z.array(z.object({ ...MapCell, correct: z.boolean().nullable() }).strict()),
  })
  .strict();
export type SessionMapResponse = z.infer<typeof SessionMapResponse>;
