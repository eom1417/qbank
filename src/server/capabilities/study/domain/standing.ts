import type { Standing } from '../../../../contracts/study-facets.js';
import type { QuestionStatus } from '../../questions/index.js';

const STATUSES: Record<Standing, readonly QuestionStatus[]> = {
  any: ['detected', 'needs_review', 'eligible', 'excluded'],
  ready: ['eligible'],
  held: ['detected', 'needs_review'],
  excluded: ['excluded'],
};

/**
 * The statuses a reader may see (S-07, M43): any on its own library; on a library shared with
 * it, ready (studiable) questions only, so held or excluded ones never show. Empty: none.
 */
export const readableStatuses = (standing: Standing, own: boolean): readonly QuestionStatus[] =>
  own ? STATUSES[standing] : STATUSES[standing].filter((status) => status === 'eligible');
