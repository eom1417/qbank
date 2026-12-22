/** The question editor's data: one draft shape for held and catalogue questions. */
import { change, type Db } from './db.js';
import { catalogEntry } from './data-library.js';
import type { HeldQuestion, HeldReason } from './data-imports.js';
import { contentOf, draftOf, type Draft } from './content.js';
import { blockers, syncHeld } from './import-actions.js';

export interface Editable {
  id: string;
  kind: 'held' | 'catalogue';
  printed: string;
  book: string;
  page: number;
  bankId: string;
  version: number;
  draft: Draft;
  /** Open reasons; empty for catalogue questions. */
  reasons: HeldReason[];
  originalDeleted: boolean;
}

function fromHeld(d: Db, h: HeldQuestion): Editable {
  const book = d.books.find((b) => b.id === h.bookId);
  const { stem, options, answer, explanation } = h;
  return {
    id: h.id,
    kind: 'held',
    printed: h.printed,
    book: h.book,
    page: h.page,
    bankId: h.bankId,
    version: h.version,
    draft: { stem, options, answer, explanation },
    reasons: h.reasons,
    originalDeleted: book?.originalDeleted ?? false,
  };
}

/** The question behind an editor id, or null when it does not exist. */
export function editableOf(d: Db, id: string): Editable | null {
  const h = d.held.find((x) => x.id === id);
  if (h) return fromHeld(d, h);
  const entry = catalogEntry(id);
  const book = d.books.find((b) => b.id === entry?.bookId);
  if (!entry || !book) return null;
  const saved = d.edits[id];
  return {
    id,
    kind: 'catalogue',
    printed: entry.printed,
    book: book.title,
    page: 0,
    bankId: entry.bankId,
    version: saved?.version ?? 1,
    draft: draftOf(contentOf(d, id)),
    reasons: [],
    originalDeleted: book.originalDeleted,
  };
}

/** What still blocks the draft once the owner's resolved reasons are taken away. */
export function openBlockers(e: Editable, draft: Draft, resolved: readonly HeldReason[]) {
  const asHeld = { ...draft, reasons: e.reasons.filter((r) => !resolved.includes(r)) };
  return blockers(asHeld as HeldQuestion);
}

/** Saves a new version; a held question becomes ready only when nothing blocks it. */
export function saveDraft(e: Editable, draft: Draft, resolved: readonly HeldReason[]) {
  const open = openBlockers(e, draft, resolved);
  const version = e.version + 1;
  if (e.kind === 'catalogue') {
    change((d) => ({ ...d, edits: { ...d.edits, [e.id]: { ...draft, version } } }));
    return open;
  }
  const reasons = e.reasons.filter((r) => !resolved.includes(r));
  const status = open.length === 0 ? 'ready' : 'held';
  change((d) =>
    syncHeld({
      ...d,
      held: d.held.map((h) => (h.id === e.id ? { ...h, ...draft, reasons, status, version } : h)),
    }),
  );
  return open;
}

/** A simulated second reading of the page (fidelity): one wording differs. */
export const pageReading = (stem: string) =>
  stem.replace('second-degree heart block', 'second-degree (Mobitz II) heart block');

export interface DiffWord {
  text: string;
  kind: 'same' | 'added' | 'removed';
}

type Table = (i: number, j: number) => number;

/** Longest-common-subsequence lengths for every suffix pair, read through `at(i, j)`. */
function lcsTable(a: readonly string[], b: readonly string[]): Table {
  const rows = a.map(() => b.map(() => 0));
  const at: Table = (i, j) => rows[i]?.[j] ?? 0;
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      (rows[i] as number[])[j] =
        a[i] === b[j] ? at(i + 1, j + 1) + 1 : Math.max(at(i + 1, j), at(i, j + 1));
  return at;
}

/** Which way the walk steps at (i, j): keep, add from `b`, or remove from `a`. */
function step(a: readonly string[], b: readonly string[], at: Table, i: number, j: number) {
  if (i < a.length && a[i] === b[j]) return 'same';
  if (j >= b.length) return 'removed';
  return i >= a.length || at(i, j + 1) >= at(i + 1, j) ? 'added' : 'removed';
}

/** Word-level difference from `from` to `to`. */
export function wordDiff(from: string, to: string): DiffWord[] {
  const a = from.split(/\s+/).filter(Boolean);
  const b = to.split(/\s+/).filter(Boolean);
  const at = lcsTable(a, b);
  const out: DiffWord[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    const kind = step(a, b, at, i, j);
    out.push({ text: (kind === 'added' ? b[j] : a[i]) as string, kind });
    if (kind !== 'added') i++;
    if (kind !== 'removed') j++;
  }
  return out;
}
