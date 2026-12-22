import { change, type Db } from './db.js';
import type { Tag, TagLevel } from './data-library.js';
import { studyEntries } from './content.js';
import { outcomeOf } from './sessions.js';

/** Studyable questions of a bank. */
export const bankQuestions = (d: Db, bankId: string) =>
  studyEntries(d).filter((c) => c.bankId === bankId);

export function bankCounts(d: Db, bankId: string) {
  return {
    books: d.books.filter((b) => b.bankId === bankId).length,
    ready: bankQuestions(d, bankId).length,
    held: d.held.filter((h) => h.bankId === bankId && h.status === 'held').length,
  };
}

/** When a bank was last studied (latest session touching one of its questions). */
export function lastStudied(d: Db, bankId: string): number | null {
  const ids = new Set(bankQuestions(d, bankId).map((c) => c.id));
  const times = d.sessions
    .filter((s) => s.questionIds.some((id) => ids.has(id.split('~')[0] ?? id)))
    .map((s) => s.finishedAt ?? s.startedAt);
  return times.length ? Math.max(...times) : null;
}

/** The last result recorded for a question, if it was ever answered. */
export function lastResult(d: Db, questionId: string) {
  for (const s of [...d.sessions].reverse()) {
    const i = s.questionIds.findIndex((id) => id.split('~')[0] === questionId);
    if (i >= 0 && s.kind !== 'take') return outcomeOf(questionId, s.items[i], s.questions);
  }
  return null;
}

/** Creates an empty bank and returns its id. */
export function createBank(name: string): string {
  const id = `b-${Date.now().toString(36)}`;
  change((d) => ({ ...d, banks: [...d.banks, { id, name, sharedBy: null, archived: false }] }));
  return id;
}

export const renameBank = (id: string, name: string) =>
  change((d) => ({ ...d, banks: d.banks.map((b) => (b.id === id ? { ...b, name } : b)) }));

export const setArchived = (id: string, archived: boolean) =>
  change((d) => ({ ...d, banks: d.banks.map((b) => (b.id === id ? { ...b, archived } : b)) }));

/** Simulated deletion: removes the bank from this browser's data (reset restores it). */
export const deleteBank = (id: string) =>
  change((d) => ({ ...d, banks: d.banks.filter((b) => b.id !== id) }));

export const setEditionYear = (bookId: string, editionYear: number) =>
  change((d) => ({
    ...d,
    books: d.books.map((b) => (b.id === bookId ? { ...b, editionYear } : b)),
  }));

export const deleteOriginal = (bookId: string) =>
  change((d) => ({
    ...d,
    books: d.books.map((b) => (b.id === bookId ? { ...b, originalDeleted: true } : b)),
  }));

/** Adds a classification to questions; manual assignments are never removed by this. */
export const assign = (ids: readonly string[], tagId: string) =>
  change((d) => ({
    ...d,
    assignments: {
      ...d.assignments,
      ...Object.fromEntries(
        ids.map((id) => [id, [...new Set([...(d.assignments[id] ?? []), tagId])]]),
      ),
    },
  }));

export const setFlag = (ids: readonly string[], flag: boolean) =>
  change((d) => ({
    ...d,
    marks: {
      ...d.marks,
      ...Object.fromEntries(ids.map((id) => [id, { fav: false, note: '', ...d.marks[id], flag }])),
    },
  }));

/** True when making `parent` a parent of `tag` would create a cycle. */
export function makesCycle(tags: readonly Tag[], tag: string, parent: string): boolean {
  if (tag === parent) return true;
  const up = tags.find((t) => t.id === parent)?.parents ?? [];
  return up.some((p) => makesCycle(tags, tag, p));
}

export const createTag = (name: string, level: TagLevel, parents: string[]) =>
  change((d) => ({
    ...d,
    tags: [...d.tags, { id: `t-${Date.now().toString(36)}`, name, level, parents, aliases: [] }],
  }));

export const updateTag = (id: string, patch: Partial<Tag>) =>
  change((d) => ({ ...d, tags: d.tags.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));

/** Deletes a classification; its questions stay and only lose this label. */
export const deleteTag = (id: string) =>
  change((d) => ({
    ...d,
    tags: d.tags
      .filter((t) => t.id !== id)
      .map((t) => ({ ...t, parents: t.parents.filter((p) => p !== id) })),
    assignments: Object.fromEntries(
      Object.entries(d.assignments).map(([q, tags]) => [q, tags.filter((t) => t !== id)]),
    ),
  }));

/** Merges `from` into `into`: questions move, the old name is kept as an alias. */
export const mergeTag = (from: string, into: string) =>
  change((d) => {
    const old = d.tags.find((t) => t.id === from);
    const tags = d.tags
      .filter((t) => t.id !== from)
      .map((t) =>
        t.id === into
          ? { ...t, aliases: [...t.aliases, ...(old ? [old.name, ...old.aliases] : [])] }
          : t,
      )
      .map((t) => ({ ...t, parents: t.parents.map((p) => (p === from ? into : p)) }));
    const assignments = Object.fromEntries(
      Object.entries(d.assignments).map(([q, list]) => [
        q,
        [...new Set(list.map((t) => (t === from ? into : t)))],
      ]),
    );
    return { ...d, tags, assignments };
  });

export const questionsWithTag = (d: Db, tagId: string) =>
  Object.entries(d.assignments)
    .filter(([, tags]) => tags.includes(tagId))
    .map(([id]) => id);
