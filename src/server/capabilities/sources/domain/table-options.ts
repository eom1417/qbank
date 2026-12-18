import { boxHeight, unionBox, type Box, type PageWord } from './page.js';

// M51: options printed as the rows of a small table, under a header of column names (printed
// once above the first option, or again before each). The reader sees the header as the stem's
// last lines and each option as bare values ("Decreased Increased Normal"). When every header
// cell and every value cell line up by position, each option is told with its own column names
// ("Name: value; …"), from the page's words only. Anything that does not line up stays as read.

interface Cell {
  box: Box;
  words: PageWord[];
}

export interface TableOptions {
  /** How many of the stem's last lines are the header. */
  headerLines: number;
  /** Each option as "Header: value; …", in the options' order. */
  options: string[];
}

/** Fewer columns is a list, not a table. */
const MIN_COLUMNS = 2;
/** At most this many of the stem's last lines may be the header (multi-line cells). */
const MAX_HEADER_LINES = 4;
/** Share of a word's height: a wider gap starts a new cell, a smaller offset still lines up. */
const CELL_GAP = 0.5;

const middle = (box: Box) => (box.x0 + box.x1) / 2;

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

/** The words split into cells across the line: a gap wider than `gap` starts the next. */
function cellsOf(words: readonly PageWord[], gap: number): Cell[] {
  const cells: Cell[] = [];
  for (const word of [...words].sort((a, b) => a.box.x0 - b.box.x0)) {
    const last = cells.at(-1);
    if (last && word.box.x0 - last.box.x1 <= gap) {
      last.words.push(word);
      last.box = unionBox([last.box, word.box]);
    } else cells.push({ box: word.box, words: [word] });
  }
  return cells;
}

/** Two cells of one column: their left edges, middles or right edges meet. */
const aligned = (a: Box, b: Box, tolerance: number) =>
  Math.abs(a.x0 - b.x0) <= tolerance ||
  Math.abs(middle(a) - middle(b)) <= tolerance ||
  Math.abs(a.x1 - b.x1) <= tolerance;

/** A cell's words in reading order: row by row (a multi-line cell), left to right in a row. */
function cellText(cell: Cell): string {
  const rows: PageWord[][] = [];
  for (const word of [...cell.words].sort((a, b) => a.box.y0 - b.box.y0)) {
    const row = rows.find(
      (one) => Math.abs((one[0]?.box.y0 ?? 0) - word.box.y0) < boxHeight(word.box) / 2,
    );
    if (row) row.push(word);
    else rows.push([word]);
  }
  return rows
    .map((row) =>
      row
        .sort((a, b) => a.box.x0 - b.box.x0)
        .map((w) => w.text)
        .join(' '),
    )
    .join(' ');
}

/** Every row has as many cells as the first, each lined up with the first row's: the columns. */
function columnsOf(rows: readonly Cell[][], tolerance: number): Box[] | null {
  const [first] = rows;
  if (!first || first.length < MIN_COLUMNS) return null;
  const fits = (row: readonly Cell[]) =>
    row.length === first.length &&
    row.every((cell, at) => aligned(cell.box, first[at]?.box ?? cell.box, tolerance));
  return rows.every(fits) ? first.map((cell) => cell.box) : null;
}

/** One option as printed: its label's box (null when it has none) and its other words. */
export interface TableRow {
  label: Box | null;
  words: readonly PageWord[];
}

/** The labels' column, when every option prints its label at one place. */
function labelColumn(rows: readonly TableRow[], gap: number): Box | null {
  const first = rows[0]?.label;
  if (!first) return null;
  return rows.every((row) => row.label && aligned(row.label, first, gap)) ? first : null;
}

/**
 * Header words by the column they stand over (the labels' column first, when there is one), or
 * null when one stands left of every column. A cell may be wider than its values, never reach
 * into the next column, and must line up with its column.
 */
function overColumns(words: readonly PageWord[], columns: readonly Box[], gap: number) {
  const groups: PageWord[][] = columns.map(() => []);
  for (const word of words) {
    const at = columns.findLastIndex((column) => column.x0 - gap <= word.box.x0);
    if (at < 0) return null;
    groups[at]?.push(word);
  }
  const fits = groups.every((group, at) => {
    if (group.length === 0) return true;
    const box = unionBox(group.map((word) => word.box));
    const next = columns[at + 1];
    return aligned(box, columns[at] ?? box, gap) && (!next || box.x1 < next.x0);
  });
  return fits ? groups : null;
}

/** How many of the stem's last lines are header lines over these columns. */
function headerCount(stem: readonly (readonly PageWord[])[], columns: Box[], gap: number) {
  let count = 0;
  const most = Math.min(MAX_HEADER_LINES, stem.length - 1);
  const header = (words: readonly PageWord[] = []) =>
    words.length > 0 && overColumns(words, columns, gap) !== null;
  while (count < most && header(stem[stem.length - 1 - count])) count += 1;
  return count;
}

/** Each value column's name from the header lines; null when one column has none. */
function namesOf(header: readonly PageWord[], columns: Box[], label: Box | null, gap: number) {
  const groups = overColumns(header, label ? [label, ...columns] : columns, gap);
  const named = groups?.slice(label ? 1 : 0);
  if (!named || named.some((group) => group.length === 0)) return null;
  return named.map((words) => cellText({ box: unionBox(words.map((w) => w.box)), words }));
}

/**
 * The options as table rows with their column names, or null when the page does not show a
 * table whose header and rows line up. `stem` is the stem's lines (words), `rows` each option's
 * label and other words.
 */
export function tableOptions(
  stem: readonly (readonly PageWord[])[],
  rows: readonly TableRow[],
): TableOptions | null {
  if (rows.length < 2 || rows.some((row) => row.words.length === 0)) return null;
  const gap = median(rows.flatMap((row) => row.words.map((w) => boxHeight(w.box)))) * CELL_GAP;
  const valueRows = rows.map((row) => cellsOf(row.words, gap));
  const columns = columnsOf(valueRows, gap);
  if (!columns) return null;
  const label = labelColumn(rows, gap);
  const headerLines = headerCount(stem, label ? [label, ...columns] : columns, gap);
  const header = stem.slice(stem.length - headerLines).flat();
  const names = headerLines > 0 ? namesOf(header, columns, label, gap) : null;
  if (!names) return null;
  const options = valueRows.map((row) =>
    row.map((cell, at) => `${names[at] ?? ''}: ${cellText(cell)}`).join('; '),
  );
  return { headerLines, options };
}
