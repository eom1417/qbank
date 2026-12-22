/** What each question says now: authored text, the owner's saved edits and corrected imports. */
import type { Block } from '../../design-system/components/xr/study/model.js';
import type { SimQuestion } from './blocks.js';
import { CATALOG, type CatalogEntry } from './data-library.js';
import type { HeldQuestion } from './data-imports.js';
import type { Db } from './db.js';
import { baseId, questionById } from './sessions.js';

export interface Draft {
  stem: string;
  options: string[];
  answer: string | null;
  explanation: string;
}

export interface SavedEdit extends Draft {
  version: number;
}

const letterAt = (i: number) => String.fromCharCode(65 + i);

const PLACEHOLDER: Partial<Record<Block['kind'], string>> = {
  table: '[table]',
  figure: '[figure]',
};

function blockText(b: Block): string {
  if (b.kind === 'p' || b.kind === 'h') return b.text;
  return b.kind === 'list' ? b.items.join('\n') : (PLACEHOLDER[b.kind] ?? '');
}

const textOf = (blocks: readonly Block[]) => blocks.map(blockText).join('\n\n');

/** Edited text back into blocks; untouched paragraphs, tables and figures keep their originals. */
function blocksFrom(text: string, original: readonly Block[]): Block[] {
  const left = [...original];
  return text
    .split(/\n{2,}/)
    .filter((part) => part.trim())
    .map((part) => {
      const at = left.findIndex((b) => blockText(b) === part);
      return at < 0 ? { kind: 'p', text: part } : (left.splice(at, 1)[0] as Block);
    });
}

export function draftOf(q: SimQuestion): Draft {
  return {
    stem: textOf(q.view.stem),
    options: q.view.options.map((o) => textOf(o.blocks)),
    answer: q.reveal.correct[0] ?? null,
    explanation: textOf(q.reveal.explanation),
  };
}

function edited(q: SimQuestion, edit: Draft): SimQuestion {
  const sameKey = edit.answer === (q.reveal.correct[0] ?? null);
  const correct = sameKey ? q.reveal.correct : edit.answer ? [edit.answer] : [];
  return {
    view: {
      ...q.view,
      stem: blocksFrom(edit.stem, q.view.stem),
      options: edit.options.map((text, i) => ({
        letter: letterAt(i),
        blocks: blocksFrom(text, q.view.options[i]?.blocks ?? []),
      })),
      choose: Math.max(1, correct.length),
    },
    reveal: {
      ...q.reveal,
      correct,
      explanation: blocksFrom(edit.explanation, q.reveal.explanation),
    },
  };
}

function imported(h: HeldQuestion): SimQuestion {
  return {
    view: {
      id: h.id,
      lang: 'en',
      source: `${h.book} · ${h.printed}`,
      topics: [],
      stem: blocksFrom(h.stem, []),
      options: h.options.map((text, i) => ({
        letter: letterAt(i),
        blocks: [{ kind: 'p', text }],
      })),
      choose: 1,
      media: {},
    },
    reveal: {
      correct: h.answer ? [h.answer] : [],
      explanation: blocksFrom(h.explanation, []),
      sourceName: h.book,
      references: [],
    },
  };
}

/** The current text of a question; repeats in a session (`id~n`) keep their own identity. */
export function contentOf(d: Db, id: string): SimQuestion {
  const base = baseId(id);
  const held = d.held.find((h) => h.id === base);
  const edit = d.edits[base];
  const q = held ? imported(held) : questionById(base);
  const now = !held && edit ? edited(q, edit) : q;
  return id === base ? now : { ...now, view: { ...now.view, id } };
}

/** Copies kept with a session so later edits never change it (frozen history). */
export function snapshotOf(d: Db, ids: readonly string[]): Record<string, SimQuestion> {
  const changed = ids.map(baseId).filter((id) => d.edits[id] || d.held.some((h) => h.id === id));
  return Object.fromEntries(changed.map((id) => [id, contentOf(d, id)]));
}

const asEntry = (h: HeldQuestion): CatalogEntry => ({
  id: h.id,
  bankId: h.bankId,
  bookId: h.bookId,
  printed: h.printed,
});

/** Every question that can be studied: the catalogue plus imported questions that are ready. */
export const studyEntries = (d: Db): CatalogEntry[] => [
  ...CATALOG,
  ...d.held.filter((h) => h.status === 'ready').map(asEntry),
];

export const entryOf = (d: Db, id: string) => studyEntries(d).find((e) => e.id === baseId(id));
