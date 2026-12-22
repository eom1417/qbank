/**
 * A stored question field as the study workspace shows it: blocks of plain text (each line a
 * paragraph, bulleted lines a list, framed lines a table, DF-17) and the map between offsets in the stored text, which
 * the server keeps highlights in (STU-04), and offsets in the shown text, which the workspace
 * selects and paints in. The shown text is the pieces one after another, in page order.
 */
import type { Block } from '../../../design-system/components/xr/study/model.js';
import { parseRichText, type Block as RichBlock, type Piece } from '../../exam-ui/rich-text.js';

interface Mapped {
  shown: number;
  raw: number;
  length: number;
}

export interface FieldLayout {
  blocks: Block[];
  pieces: Mapped[];
}

export interface OffsetSpan {
  start: number;
  end: number;
}

/** A printed bullet at the start of a line; the list draws its own. */
const BULLET = /^[•●▪◦]\s+/;
/** One measured value ("7.08", "3,850 ng/L"); a range or a limit is words to read, not to align. */
const VALUE = /^[-−]?\d[\d,.]*(?!\S*\s*[–-]\s*\d)(\s?[^\d\s–-].*)?$/;

/** The columns after the first whose every cell is a value: aligned as numbers. */
function numericColumns(rows: readonly (readonly string[])[]): number[] {
  const columns = (rows[0] ?? []).map((_, i) => i).slice(1);
  return columns.filter((i) => rows.every((row) => VALUE.test(row[i] ?? '')));
}

function tableBlock(b: Extract<RichBlock, { kind: 'table' }>): Block {
  const rows = b.rows.map((r) => r.map((c) => c.text));
  return { kind: 'table', head: b.header.map((c) => c.text), rows, numeric: numericColumns(rows) };
}

/** The piece without its printed bullet, its offset moved past it; null when it has none. */
function bulletItem(b: RichBlock): Piece | null {
  const mark = b.kind === 'paragraph' ? BULLET.exec(b.piece.text)?.[0] : undefined;
  if (b.kind !== 'paragraph' || !mark) return null;
  return { start: b.piece.start + mark.length, text: b.piece.text.slice(mark.length) };
}

/** The blocks shown: a run of bulleted lines is one list, a table keeps its columns. */
function shownBlocks(rich: readonly RichBlock[]): Block[] {
  const blocks: Block[] = [];
  for (const b of rich) {
    const item = bulletItem(b);
    const last = blocks.at(-1);
    if (item && last?.kind === 'list') last.items.push(item.text);
    else if (item) blocks.push({ kind: 'list', items: [item.text] });
    else blocks.push(b.kind === 'paragraph' ? { kind: 'p', text: b.piece.text } : tableBlock(b));
  }
  return blocks;
}

const piecesOf = (b: RichBlock): Piece[] =>
  b.kind === 'paragraph' ? [bulletItem(b) ?? b.piece] : [...b.header, ...b.rows.flat()];

export function layoutField(text: string, options: { from?: number; tables?: boolean } = {}) {
  const rich = parseRichText(text, options);
  const pieces: Mapped[] = [];
  let shown = 0;
  for (const piece of rich.flatMap(piecesOf)) {
    pieces.push({ shown, raw: piece.start, length: piece.text.length });
    shown += piece.text.length;
  }
  return { blocks: shownBlocks(rich), pieces };
}

/** A shown span in stored offsets; null when it lies outside every piece. */
export function spanToRaw(layout: FieldLayout, span: OffsetSpan): OffsetSpan | null {
  const first = layout.pieces.find((p) => span.start < p.shown + p.length);
  const last = layout.pieces.findLast((p) => span.end > p.shown);
  if (!first || !last) return null;
  const start = first.raw + Math.max(0, span.start - first.shown);
  const end = last.raw + Math.min(last.length, span.end - last.shown);
  return end > start ? { start, end } : null;
}

/** A stored span in shown offsets; edges on hidden characters move onto the shown text. */
export function spanToDisplay(layout: FieldLayout, span: OffsetSpan): OffsetSpan | null {
  const first = layout.pieces.find((p) => span.start < p.raw + p.length);
  const last = layout.pieces.findLast((p) => span.end > p.raw);
  if (!first || !last) return null;
  const start = first.shown + Math.max(0, span.start - first.raw);
  const end = last.shown + Math.min(last.length, span.end - last.raw);
  return end > start ? { start, end } : null;
}
