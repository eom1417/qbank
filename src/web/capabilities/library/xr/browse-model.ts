import type { BrowseQuery, BrowseRequest } from '../../../../contracts/browse.js';
import type { StudyScope } from '../../../../contracts/study.js';

export type Mark = 'flag' | 'fav' | 'note';
type Parsed = Pick<BrowseQuery, 'status' | 'history' | 'sort'>;

/** The browser's own filters; the place filters (books, years, tags) are the study scope's. */
export interface BrowseFilter {
  text: string;
  /** One bank, or '' for all of them. */
  bankId: string;
  status: Parsed['status'];
  history: Parsed['history'];
  marks: Mark[];
  sort: Parsed['sort'];
}

export const NO_FILTER: BrowseFilter = {
  text: '',
  bankId: '',
  status: 'any',
  history: 'any',
  marks: [],
  sort: 'book',
};

export const PAGE_SIZE = 50;

export type Collection = 'flagged' | 'favourites' | 'notes' | 'unclassified';

const MARKS: Record<Collection, Mark[]> = {
  flagged: ['flag'],
  favourites: ['fav'],
  notes: ['note'],
  unclassified: [],
};

export const isCollection = (value: string | null): value is Collection =>
  value !== null && value in MARKS;

/** Filters preset by a collection link (Flagged, Favourites, Notes); Unclassified is a scope. */
export const collectionFilter = (collection: string | null): BrowseFilter =>
  isCollection(collection) ? { ...NO_FILTER, marks: MARKS[collection] } : NO_FILTER;

/** The server request for these filters over this scope, one page of it. */
export function requestOf(filter: BrowseFilter, scope: StudyScope, page: number): BrowseRequest {
  const text = filter.text.trim();
  return {
    scope: {
      ...scope,
      ...(filter.marks.includes('flag') ? { flaggedOnly: true } : {}),
      ...(filter.marks.includes('fav') ? { favoritesOnly: true } : {}),
    },
    ...(text ? { q: text } : {}),
    ...(filter.marks.includes('note') ? { noted: true } : {}),
    status: filter.status,
    history: filter.history,
    sort: filter.sort,
    offset: page * PAGE_SIZE,
    limit: PAGE_SIZE,
  };
}
