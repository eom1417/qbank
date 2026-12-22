import { z } from 'zod';
import { StudyScope } from './study.js';
import { Standing } from './study-facets.js';

/** How many rows one page of the browser holds at most (no unbounded lists). */
export const BROWSE_PAGE_MAX = 100;

/**
 * The question browser's request (S-07, FR-17-001, FR-17-006): the same place filters as a
 * study scope (banks, books, systems, category branches, topics, marks), over the whole library
 * (up to 200 banks), plus words, where the question stands, the learner's own history and notes.
 */
export const BrowseRequest = z
  .object({
    scope: StudyScope.extend({ bankIds: z.array(z.uuid()).min(1).max(200) }),
    q: z.string().trim().max(200).optional(),
    /** ready = eligible; held = detected or needs review; excluded. */
    status: Standing.default('any'),
    /** Last answer wrong, never answered, or due for review again. */
    history: z.enum(['any', 'incorrect', 'never', 'due']).default('any'),
    /** Only questions the learner wrote a note on. */
    noted: z.boolean().optional(),
    /** Book then number; printed number; status; weakest first. */
    sort: z.enum(['book', 'printed', 'status', 'last']).default('book'),
    offset: z.number().int().min(0).default(0),
    limit: z.number().int().min(1).max(BROWSE_PAGE_MAX).default(50),
  })
  .strict();
export type BrowseRequest = z.input<typeof BrowseRequest>;
export type BrowseQuery = z.infer<typeof BrowseRequest>;

export const BrowseRow = z
  .object({
    id: z.uuid(),
    bankId: z.uuid(),
    excerpt: z.string(),
    /** The printed question number and page in its book. */
    number: z.number().int(),
    page: z.number().int(),
    status: z.enum(['detected', 'needs_review', 'eligible', 'excluded']),
    /** The book's name (its file name without `.pdf`) and its edition year, null when unknown. */
    book: z.string(),
    year: z.number().int().nullable(),
    /** The question's own classifications (exam, year and source tags aside). */
    tagIds: z.array(z.uuid()),
    flagged: z.boolean(),
    favorite: z.boolean(),
    noted: z.boolean(),
    /** The learner's last result on it; null when never answered. */
    last: z.enum(['correct', 'incorrect']).nullable(),
  })
  .strict();
export type BrowseRow = z.infer<typeof BrowseRow>;

/** One page of matches and how many match in all (counted by the server, never capped). */
export const BrowseResponse = z
  .object({ total: z.number().int(), results: z.array(BrowseRow) })
  .strict();
export type BrowseResponse = z.infer<typeof BrowseResponse>;

/** The browser's bulk mark (S-07): the owner's flag or favourite on up to a page of questions. */
export const BulkMarkRequest = z
  .object({
    questionIds: z.array(z.uuid()).min(1).max(BROWSE_PAGE_MAX),
    flagged: z.boolean().optional(),
    favorite: z.boolean().optional(),
  })
  .strict();
export const BulkMarkResponse = z.object({ changed: z.number().int() }).strict();
