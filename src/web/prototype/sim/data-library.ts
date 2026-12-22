/** Synthetic library: banks, books, the classification tree and where each question lives. */

export interface Bank {
  id: string;
  name: string;
  /** Someone else's bank this account was invited to (read-only here). */
  sharedBy: string | null;
  archived: boolean;
}

export interface Book {
  id: string;
  bankId: string;
  title: string;
  editionYear: number;
  pages: number;
  importedDaysAgo: number;
  /** The original file is kept 7 days after its import ends, then deleted (D2). */
  originalDeleted: boolean;
}

export type TagLevel = 'system' | 'category' | 'subtopic';
export interface Tag {
  id: string;
  name: string;
  level: TagLevel;
  parents: string[];
  aliases: string[];
}

export interface CatalogEntry {
  id: string;
  bankId: string;
  bookId: string;
  printed: string;
}

const bank = (
  id: string,
  name: string,
  sharedBy: string | null = null,
  archived = false,
): Bank => ({
  id,
  name,
  sharedBy,
  archived,
});

export const SEED_BANKS: Bank[] = [
  bank('cardio', 'Cardiology and renal review'),
  bank('medicine', 'General medicine'),
  bank('arabic', 'بنك المراجعة العربي'),
  bank('emergency', 'Emergency medicine', 'Simulated colleague'),
  bank('old', 'Old notes 2021', null, true),
];

type BookRow = [
  id: string,
  bankId: string,
  title: string,
  year: number,
  pages: number,
  ago: number,
];
const BOOK_ROWS: BookRow[] = [
  ['bk-cardio-24', 'cardio', 'Simulated Review Bank · Cardiology', 2024, 196, 3],
  ['bk-renal-23', 'cardio', 'Simulated Review Bank · Renal', 2023, 88, 12],
  ['bk-med-25', 'medicine', 'Simulated Review Bank · Medicine', 2025, 240, 1],
  ['bk-med-23', 'medicine', 'Simulated Review Bank · Medicine', 2023, 224, 40],
  ['bk-ar-24', 'arabic', 'بنك مراجعة محاكى · الطب العام', 2024, 132, 20],
  ['bk-em-24', 'emergency', 'Simulated Emergency Review', 2024, 150, 30],
  ['bk-old-21', 'old', 'Lecture notes', 2021, 60, 400],
];
export const SEED_BOOKS: Book[] = BOOK_ROWS.map(([id, bankId, title, year, pages, ago]) => ({
  id,
  bankId,
  title,
  editionYear: year,
  pages,
  importedDaysAgo: ago,
  originalDeleted: ago > 7,
}));

type CatalogRow = [id: string, bookId: string, printed: string, tags: string[]];
const CATALOG_ROWS: CatalogRow[] = [
  ['sim-cardio-58', 'bk-cardio-24', 'Q 58', ['cardio', 'acs']],
  ['sim-cardio-61', 'bk-cardio-24', 'Q 61', ['cardio', 'arrhythmia']],
  ['sim-renal-22', 'bk-renal-23', 'Q 22', ['renal', 'acid-base']],
  ['sim-case-4a', 'bk-cardio-24', 'Q 70', ['cardio', 'hf']],
  ['sim-case-4b', 'bk-cardio-24', 'Q 71', ['cardio', 'hf', 'hf-drugs']],
  ['sim-case-4c', 'bk-cardio-24', 'Q 72', ['cardio', 'hf']],
  ['sim-endo-14', 'bk-med-25', 'Q 14', ['endo', 'dka']],
  ['sim-endo-31', 'bk-med-23', 'Q 31', ['endo', 'sodium']],
  ['sim-resp-08', 'bk-em-24', 'Q 8', ['resp', 'pleural']],
  ['sim-ar-peds-9', 'bk-ar-24', 'س 9', ['peds']],
  ['sim-ar-endo-17', 'bk-ar-24', 'س 17', ['endo', 'diabetes']],
  ['sim-mixed-haem-5', 'bk-ar-24', 'س 5', []],
  ['sim-pharm-40', 'bk-med-25', 'Q 40', ['pharm']],
  ['sim-neuro-12', 'bk-em-24', 'Q 12', ['neuro', 'stroke']],
];

const bookBank = (bookId: string) => BOOK_ROWS.find((row) => row[0] === bookId)?.[1] ?? '';

export const CATALOG: CatalogEntry[] = CATALOG_ROWS.map(([id, bookId, printed]) => ({
  id,
  bankId: bookBank(bookId),
  bookId,
  printed,
}));

export const SEED_ASSIGNMENTS: Record<string, string[]> = Object.fromEntries(
  CATALOG_ROWS.map(([id, , , tags]) => [id, tags]),
);

type TagRow = [id: string, name: string, level: TagLevel, parents: string[], aliases?: string[]];
const TAG_ROWS: TagRow[] = [
  ['cardio', 'Cardiology', 'system', [], ['Cardiovascular']],
  ['renal', 'Renal', 'system', [], ['Nephrology']],
  ['endo', 'Endocrinology', 'system', []],
  ['resp', 'Respiratory', 'system', []],
  ['neuro', 'Neurology', 'system', []],
  ['peds', 'طب الأطفال', 'system', [], ['Paediatrics']],
  ['pharm', 'Pharmacology', 'system', []],
  ['acs', 'Acute coronary syndromes', 'category', ['cardio']],
  ['arrhythmia', 'Arrhythmias', 'category', ['cardio']],
  ['hf', 'Heart failure', 'category', ['cardio']],
  ['hf-drugs', 'Drug therapy', 'subtopic', ['hf', 'pharm']],
  ['acid-base', 'Acid–base', 'category', ['renal']],
  ['dka', 'Diabetes emergencies', 'category', ['endo']],
  ['diabetes', 'السكري', 'category', ['endo']],
  ['sodium', 'Sodium disorders', 'category', ['endo', 'renal']],
  ['pleural', 'Pleural disease', 'category', ['resp']],
  ['stroke', 'Stroke', 'category', ['neuro']],
];
export const SEED_TAGS: Tag[] = TAG_ROWS.map(([id, name, level, parents, aliases = []]) => ({
  id,
  name,
  level,
  parents,
  aliases,
}));

export const catalogEntry = (questionId: string) =>
  CATALOG.find((c) => c.id === questionId.split('~')[0]);
