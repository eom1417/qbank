import { contentOf } from './content.js';
import type { Db } from './db.js';
import { CATALOG, type CatalogEntry } from './data-library.js';
import type { HeldQuestion, HeldStatus } from './data-imports.js';
import { lastResult } from './library-actions.js';
import { studyBanks } from './pool.js';
import { preview } from './rules.js';

export interface BrowseRow {
  id: string;
  excerpt: string;
  bankId: string;
  book: string;
  year: number;
  printed: string;
  tags: string[];
  status: HeldStatus;
  flag: boolean;
  fav: boolean;
  note: boolean;
  last: 'correct' | 'incorrect' | 'unanswered' | null;
  lang: 'en' | 'ar';
}

export interface BrowseFilter {
  text: string;
  bankId: string;
  system: string;
  status: 'any' | HeldStatus;
  marks: ('flag' | 'fav' | 'note')[];
  history: 'any' | 'incorrect' | 'unanswered' | 'never';
  unclassified: boolean;
  sort: 'book' | 'printed' | 'status' | 'last';
}

export const NO_FILTER: BrowseFilter = {
  text: '',
  bankId: '',
  system: '',
  status: 'any',
  marks: [],
  history: 'any',
  unclassified: false,
  sort: 'book',
};

function readyRow(d: Db, c: CatalogEntry): BrowseRow {
  const q = contentOf(d, c.id).view;
  const m = d.marks[c.id] ?? { flag: false, fav: false, note: '' };
  const book = d.books.find((b) => b.id === c.bookId) ?? { title: '', editionYear: 0 };
  return {
    id: c.id,
    excerpt: preview(q),
    bankId: c.bankId,
    book: book.title,
    year: book.editionYear,
    printed: c.printed,
    tags: d.assignments[c.id] ?? [],
    status: 'ready',
    flag: m.flag,
    fav: m.fav,
    note: m.note.trim() !== '',
    last: lastResult(d, c.id),
    lang: q.lang,
  };
}

/** A question from an import: held until corrected, then studied like any other. */
function importedRow(d: Db, h: HeldQuestion): BrowseRow {
  return { ...readyRow(d, h), book: h.book.replace(/ \(\d{4}\)$/, ''), status: h.status };
}

/** Ready questions from the catalogue and, for the owner, held ones from imports. */
export function browseRows(d: Db): BrowseRow[] {
  const banks = studyBanks(d).map((b) => b.id);
  const ready = CATALOG.filter((c) => banks.includes(c.bankId)).map((c) => readyRow(d, c));
  const imported = d.held
    .filter((h) => banks.includes(h.bankId))
    .filter((h) => d.role === 'owner' || h.status === 'ready');
  return [...ready, ...imported.map((h) => importedRow(d, h))];
}

const HISTORY: Record<BrowseFilter['history'], (r: BrowseRow) => boolean> = {
  any: () => true,
  incorrect: (r) => r.last === 'incorrect',
  unanswered: (r) => r.last === 'unanswered',
  never: (r) => r.last === null,
};

/** One test per filter; a row is shown when every test passes. */
function tests(f: BrowseFilter): ((r: BrowseRow) => boolean)[] {
  const text = f.text.trim().toLowerCase();
  const has = (r: BrowseRow) =>
    r.excerpt.toLowerCase().includes(text) || r.printed.toLowerCase().includes(text);
  return [
    (r) => !text || has(r),
    (r) => !f.bankId || r.bankId === f.bankId,
    (r) => !f.system || r.tags.includes(f.system),
    (r) => f.status === 'any' || r.status === f.status,
    (r) => f.marks.every((m) => r[m]),
    HISTORY[f.history],
    (r) => !f.unclassified || (r.status === 'ready' && r.tags.length === 0),
  ];
}

const LAST = { incorrect: 0, unanswered: 1, correct: 2 };
const lastRank = (r: BrowseRow) => (r.last === null ? 3 : LAST[r.last]);
const byPrinted = (a: BrowseRow, b: BrowseRow) =>
  a.printed.localeCompare(b.printed, 'en', { numeric: true });

const ORDER: Record<BrowseFilter['sort'], (a: BrowseRow, b: BrowseRow) => number> = {
  book: (a, b) => a.book.localeCompare(b.book) || b.year - a.year || byPrinted(a, b),
  printed: byPrinted,
  status: (a, b) => a.status.localeCompare(b.status) || byPrinted(a, b),
  last: (a, b) => lastRank(a) - lastRank(b) || byPrinted(a, b),
};

export function applyFilter(rows: readonly BrowseRow[], f: BrowseFilter): BrowseRow[] {
  const all = tests(f);
  return rows.filter((r) => all.every((test) => test(r))).sort(ORDER[f.sort]);
}

/** Filters preset by a collection link (Flagged, Favourites, Notes, Unclassified). */
export function collectionFilter(collection: string | null): BrowseFilter {
  if (collection === 'flagged') return { ...NO_FILTER, marks: ['flag'] };
  if (collection === 'favourites') return { ...NO_FILTER, marks: ['fav'] };
  if (collection === 'notes') return { ...NO_FILTER, marks: ['note'] };
  if (collection === 'unclassified') return { ...NO_FILTER, unclassified: true };
  return NO_FILTER;
}
