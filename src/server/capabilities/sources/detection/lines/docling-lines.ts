import type { DoclingDocument, DoclingItem, DoclingTable } from '../../adapters/docling.js';
import { answerOpening, inlineAnswer } from '../../domain/key-lines.js';
import { questionLabel } from '../../domain/labels.js';
import { unionBox, type Box, type PageText, type PageWord } from '../../domain/page.js';
import type { DraftLine } from './page-lines.js';

// The document engine's reading (owner decision 2026-12-19): Docling gives the page's blocks in
// reading order and its tables as cells; each block's lines are the PDF's own lines (MuPDF's
// native line of every word), never regrouped from loose words. Nothing is dropped: a word no
// block covers stays as its own line, and a repeated running header is marked, not removed.

const SLACK = 1.5;
/** Any Arabic letter (presentation forms too): such a page keeps the page reading's RTL order. */
const ARABIC = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
const FURNITURE_LABELS = new Set(['page_header', 'page_footer']);
/** A running header repeats on at least this many pages. */
const RUNNING_PAGES = 3;

const centre = (box: Box) => ({ x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 });
const inside = (word: PageWord, box: Box) => {
  const { x, y } = centre(word.box);
  return x >= box.x0 - SLACK && x <= box.x1 + SLACK && y >= box.y0 - SLACK && y <= box.y1 + SLACK;
};

/** Whether two native lines share a baseline: most of the shorter one's height overlaps. */
function sameBaseline(a: Box, b: Box) {
  const overlap = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  return overlap > 0.5 * Math.min(a.y1 - a.y0, b.y1 - b.y0);
}

/**
 * The words of each native line (or of the block when the reading kept no native lines), top to
 * bottom. Inside one engine paragraph, native lines on one baseline (a link such as "Figure 1"
 * that the PDF writes as its own line) are one line, left to right; nothing moves across lines.
 */
function nativeGroups(words: readonly PageWord[], merge = true): PageWord[][] {
  const groups = new Map<number | string, PageWord[]>();
  for (const word of words) {
    const key = word.nativeLine ?? 'block';
    groups.set(key, [...(groups.get(key) ?? []), word]);
  }
  const lines: PageWord[][][] = [];
  const top = (line: PageWord[]) => unionBox(line.map((w) => w.box));
  for (const group of [...groups.values()].sort((a, b) => top(a).y0 - top(b).y0)) {
    const same = merge
      ? lines.find((line) => sameBaseline(top(line.flat()), top(group)))
      : undefined;
    if (same) same.push(group);
    else lines.push([group]);
  }
  return lines.map((line) => line.sort(byStart).flat());
}

/** A native line of closing punctuation only (a stray “.”) goes after the text; a bullet stays first. */
const punctuation = (group: readonly PageWord[]) => group.every((w) => /^[.,;:]+$/.test(w.text));
const byStart = (a: PageWord[], b: PageWord[]) =>
  Number(punctuation(a)) - Number(punctuation(b)) ||
  Math.min(...a.map((w) => w.box.x0)) - Math.min(...b.map((w) => w.box.x0));

/**
 * The words a block takes: every native line most of whose words lie inside it, whole (a period
 * just outside the block's box stays with its sentence); a word with no native line by itself.
 */
function claim(free: readonly PageWord[], box: Box): PageWord[] {
  const lines = new Map<number, PageWord[]>();
  for (const word of free)
    if (word.nativeLine !== undefined)
      lines.set(word.nativeLine, [...(lines.get(word.nativeLine) ?? []), word]);
  return free.filter((word) => {
    if (word.nativeLine === undefined) return inside(word, box);
    const line = lines.get(word.nativeLine) ?? [word];
    return 2 * line.filter((other) => inside(other, box)).length > line.length;
  });
}

interface Made {
  words: PageWord[];
  text?: string;
  block: string;
  furniture: boolean;
}

function draftOf(page: number, made: Made): DraftLine {
  const text = made.text ?? made.words.map((word) => word.text).join(' ');
  const box = unionBox(made.words.map((word) => word.box));
  return {
    line: { page, text, box, words: made.words, rtl: false, start: box.x0 },
    source: 'text',
    unitId: made.block,
    confidence: null,
    deviceNote: false,
    rank: 0,
    sub: 0,
    block: made.block,
    ...(made.furniture ? { furniture: true } : {}),
  };
}

/** A first cell that is only an option's letter: “C”, “C.” or “(C)”. */
const OPTION_CELL = /^\(?([A-J])[.)]?$/;

/**
 * A table whose rows are the options (M51): each row with a letter in its first cell becomes the
 * option line “C. Column: value; …” under the last header row above it (any row without a
 * letter). A book may print each option as its own one-row table. Null when the last row has no
 * letter: an ordinary table.
 */
function optionRows(grid: readonly string[][]): { row: number; text: string }[] | null {
  if (!OPTION_CELL.test(grid.at(-1)?.[0] ?? '') || (grid[0]?.length ?? 0) < 2) return null;
  let header: readonly string[] = [];
  return grid.flatMap((cells, row) => {
    const letter = OPTION_CELL.exec(cells[0] ?? '')?.[1];
    if (!letter) {
      header = cells;
      return [];
    }
    const values = cells.slice(1).map((value, at) => {
      const name = header[at + 1] ?? '';
      return name ? `${name}: ${value}` : value;
    });
    return [{ row, text: `${letter}. ${values.join('; ')}` }];
  });
}

/** A table as one line per row, its cells in columns: “| Calcium | 9.4 mg/dL |”. */
function tableRows(table: DoclingTable, block: string): Made[] {
  const grid = Array.from({ length: table.rows }, () => Array<string>(table.cols).fill(''));
  const boxes = Array.from({ length: table.rows }, () => [] as Box[]);
  for (const cell of table.cells) {
    const row = grid[cell.row];
    if (row) row[cell.col] = cell.text.replace(/\s+/g, ' ').trim();
    boxes[cell.row]?.push(cell.box ?? table.box);
  }
  const lines =
    optionRows(grid) ?? grid.map((cells, row) => ({ row, text: `| ${cells.join(' | ')} |` }));
  return lines.map(({ row, text }) => {
    const box = unionBox(boxes[row]?.length ? (boxes[row] ?? []) : [table.box]);
    return {
      words: [{ text, box, font: null }],
      text,
      block: `${block}-r${row}`,
      furniture: false,
    };
  });
}

/** The normalised text of a running header: the same words, whatever its numbers. */
const runningKey = (text: string) =>
  text.toLowerCase().replace(/\d+/g, '#').replace(/\s+/g, ' ').trim();
const namesAnAnswerOrQuestion = (text: string) =>
  inlineAnswer(text) !== null || answerOpening(text) !== null || questionLabel(text) !== null;

/** The texts that run as headers or footers: labelled so, repeated, and no answer or label. */
export function runningTexts(doc: DoclingDocument): Set<string> {
  const pages = new Map<string, Set<number>>();
  for (const item of doc.items) {
    if (item.kind !== 'text' || !FURNITURE_LABELS.has(item.label)) continue;
    if (namesAnAnswerOrQuestion(item.text)) continue;
    const key = runningKey(item.text);
    pages.set(key, (pages.get(key) ?? new Set()).add(item.page));
  }
  return new Set([...pages].filter(([, on]) => on.size >= RUNNING_PAGES).map(([key]) => key));
}

function blockLines(
  item: DoclingItem,
  block: string,
  pageWords: { free: PageWord[]; all: readonly PageWord[] },
  running: Set<string>,
) {
  const { free } = pageWords;
  if (item.kind === 'table') {
    return { made: tableRows(item, block), taken: claim(free, item.box) };
  }
  if (item.kind !== 'text') return { made: [], taken: [] };
  const taken = claim(free, item.box);
  const furniture = FURNITURE_LABELS.has(item.label) && running.has(runningKey(item.text));
  // The engine's own text only where the page has no word at all (never twice, never a note).
  const read = taken.length > 0 || pageWords.all.some((word) => inside(word, item.box));
  const made: Made[] =
    taken.length > 0 || read
      ? nativeGroups(taken).map((words) => ({ words, block, furniture }))
      : [
          {
            words: [{ text: item.text, box: item.box, font: null }],
            text: item.text,
            block,
            furniture,
          },
        ];
  return { made, taken };
}

/** A header or footer, or a block wholly above every other block of the page (a page title). */
function sitsApart(item: DoclingItem, items: readonly DoclingItem[]) {
  if (FURNITURE_LABELS.has(item.label)) return true;
  const others = items.filter((other) => other !== item && !FURNITURE_LABELS.has(other.label));
  return others.length > 0 && others.every((other) => item.box.y1 <= other.box.y0);
}

const overlapsAcross = (a: Box, b: Box) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0;

/**
 * The engine's order, mended where it puts a line after one wholly below it in the same column
 * (a block stretched by handwriting beside it): such a line moves up above it. Lines of
 * different columns keep the engine's order.
 */
function mendOrder(lines: readonly DraftLine[]): DraftLine[] {
  const result: DraftLine[] = [];
  for (const line of lines) {
    let at = result.length;
    while (at > 0) {
      const before = result[at - 1]?.line.box;
      if (!before || !overlapsAcross(before, line.line.box) || before.y0 < line.line.box.y1) break;
      at -= 1;
    }
    result.splice(at, 0, line);
  }
  return result;
}

/** Lines left out of every block, and picture lines, go where they sit on the page. */
function placeByHeight(ordered: DraftLine[], extra: DraftLine[]): DraftLine[] {
  const result = [...ordered];
  for (const line of extra) {
    const at = result.findIndex((other) => other.line.box.y0 > line.line.box.y0);
    result.splice(at < 0 ? result.length : at, 0, line);
  }
  return result;
}

/**
 * One page's lines from the engine (with the page reading's picture and device-note lines in
 * their places), or null when the engine cannot read it (no blocks, or a page
 * with any Arabic text, which stays on the page reading's right-to-left order).
 */
export function doclingPageLines(
  text: PageText,
  items: readonly DoclingItem[],
  running: Set<string>,
  pictures: readonly DraftLine[],
  notes: readonly DraftLine[] = [],
): DraftLine[] | null {
  if (items.length === 0 || text.words.some((word) => ARABIC.test(word.text))) return null;
  // Words typed over the print (a device note) stay the page reading's own note lines.
  const noted = new Set(notes.flatMap((note) => note.line.words));
  let free = text.words.filter((word) => !noted.has(word));
  const read = (item: DoclingItem, index: number) => {
    const page = { free, all: text.words };
    const { made, taken } = blockLines(item, `d${text.page}-${index}`, page, running);
    const used = new Set(taken);
    free = free.filter((word) => !used.has(word));
    return made.map((one) => draftOf(text.page, one));
  };
  // The engine lists headers and footers after the page body, and may list a page-top title
  // last: those go back where they sit on the page.
  const placed = items.map((item, index) => ({ item, index }));
  const byHeight = new Set(placed.filter((p) => sitsApart(p.item, items)).map((p) => p.index));
  const ordered = mendOrder(
    placed.filter((p) => !byHeight.has(p.index)).flatMap((p) => read(p.item, p.index)),
  );
  const edges = placed.filter((p) => byHeight.has(p.index)).flatMap((p) => read(p.item, p.index));
  const left = nativeGroups(free, false).map((words, at) =>
    draftOf(text.page, { words, block: `d${text.page}-left${at}`, furniture: false }),
  );
  return placeByHeight(ordered, [...edges, ...left, ...pictures, ...notes]);
}
