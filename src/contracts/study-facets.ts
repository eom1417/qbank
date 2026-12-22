import { z } from 'zod';
import { StudyKind, StudyScope } from './study.js';

/** Where questions stand, as a browser filters them: ready = eligible; held = detected or in review. */
export const Standing = z.enum(['any', 'ready', 'held', 'excluded']);
export type Standing = z.infer<typeof Standing>;

/**
 * What the scope holds to filter by (M42, FLT-01): a server-owned cascade. Each dimension's
 * values and "up to" counts come from the picks above it (banks, edition years, books, exam
 * years, systems, then categories, subtopics and topics), the session kind and the learner's
 * own marks; values nothing above leaves are not offered, so a stale pick can be dropped.
 * `status`: the owner's browser (S-07) may ask for another; only ready questions are studied.
 */
export const FacetsRequest = z
  .object({ scope: StudyScope, kind: StudyKind.optional(), status: Standing.optional() })
  .strict();
const Counted = { questions: z.number().int() };
export const FacetsResponse = z
  .object({
    /** Edition years of the books with questions; null is "year not known". */
    editionYears: z.array(z.object({ year: z.number().int().nullable(), ...Counted }).strict()),
    /** The books of the chosen edition years. */
    books: z.array(
      z
        .object({
          id: z.uuid(),
          fileName: z.string(),
          editionYear: z.number().int().nullable(),
          ...Counted,
        })
        .strict(),
    ),
    /** Exam years of the chosen books' questions; empty when none has one (shown only then). */
    examYears: z.array(z.object({ year: z.number().int(), ...Counted }).strict()),
    tags: z.array(
      z
        .object({
          id: z.uuid(),
          name: z.string(),
          questions: z.number().int(),
          /** M50: system, main category or subtopic; null outside the hierarchy (a topic). */
          kind: z.enum(['system', 'category', 'subtopic']).nullable(),
          /** M50: the tags it sits under (a subtopic may sit under several categories). */
          parentIds: z.array(z.uuid()),
        })
        .strict(),
    ),
    untagged: z.number().int(),
  })
  .strict();
export type FacetsResponse = z.infer<typeof FacetsResponse>;
