import { PageCheckedReason } from '../../../../contracts/questions.js';

// S-17/S-18: the server's review reasons, grouped into the few kinds the owner settles one way
// each. A code this client does not know yet falls into "other" and is never hidden.

export const CATEGORIES = [
  'missing-answer',
  'answer-doubt',
  'missing-options',
  'missing-figure',
  'ambiguous-link',
  'boundary',
  'fidelity',
  'import-error',
  'duplicate',
  'reported',
  'other',
] as const;
export type Category = (typeof CATEGORIES)[number];

const GROUPS: Record<Exclude<Category, 'other'>, readonly string[]> = {
  'missing-answer': ['no_answer'],
  'answer-doubt': [
    'key_conflict',
    'explanation_conflict',
    'ai_disagrees',
    'key_doubt',
    'answer_conflict',
    'mark_unclear',
    'none_of_options',
    'ai_suggested',
  ],
  'missing-options': ['too_few_options', 'single_option', 'malformed_options', 'duplicate_options'],
  'missing-figure': [
    'media_not_kept',
    'media_uncertain',
    'media_low_quality',
    'picture_unreadable',
    'picture_place_unsure',
  ],
  'ambiguous-link': ['numbering_gap', 'unread_question_text'],
  boundary: ['detection_doubt', 'single_signal'],
  fidelity: ['reimport_differs', 'garbled_text', 'ocr_page', 'ai_read'],
  'import-error': ['unreadable_page'],
  duplicate: ['duplicate'],
  reported: ['reported'],
};

const CATEGORY_OF = new Map<string, Category>(
  Object.entries(GROUPS).flatMap(([c, codes]) => codes.map((code) => [code, c as Category])),
);

export const categoryOf = (reason: string): Category => CATEGORY_OF.get(reason) ?? 'other';

/** The kinds a question's reasons fall into, in the fixed order, each once. */
export const categoriesOf = (reasons: readonly string[]): Category[] =>
  CATEGORIES.filter((c) => reasons.some((r) => categoryOf(r) === c));

/** The reasons of one kind the owner may settle by checking the page (BE-18). */
export const pageChecked = (reasons: readonly string[], category: Category) =>
  reasons.filter(
    (r) => categoryOf(r) === category && PageCheckedReason.safeParse(r).success,
  ) as PageCheckedReason[];

/**
 * How a kind is settled: by a check against the page (BE-18), by the owner's approval after
 * looking (the answer), by its own screen (duplicates), or by its fields (options, the key).
 */
export function settledBy(category: Category): 'check' | 'approve' | 'elsewhere' | 'fields' {
  if (category === 'duplicate') return 'elsewhere';
  if (category === 'missing-answer' || category === 'missing-options') return 'fields';
  if (category === 'answer-doubt' || category === 'other') return 'approve';
  return 'check';
}
