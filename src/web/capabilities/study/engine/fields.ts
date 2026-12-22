/**
 * A stored question field as the study workspace shows it: blocks of plain text (each line a
 * paragraph, framed lines a table, DF-17) and the map between offsets in the stored text, which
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

const blockOf = (b: RichBlock): Block =>
  b.kind === 'paragraph'
    ? { kind: 'p', text: b.piece.text }
    : {
        kind: 'table',
        head: b.header.map((c) => c.text),
        rows: b.rows.map((r) => r.map((c) => c.text)),
        numeric: [],
      };

const piecesOf = (b: RichBlock): Piece[] =>
  b.kind === 'paragraph' ? [b.piece] : [...b.header, ...b.rows.flat()];

export function layoutField(text: string, options: { from?: number; tables?: boolean } = {}) {
  const rich = parseRichText(text, options);
  const pieces: Mapped[] = [];
  let shown = 0;
  for (const piece of rich.flatMap(piecesOf)) {
    pieces.push({ shown, raw: piece.start, length: piece.text.length });
    shown += piece.text.length;
  }
  return { blocks: rich.map(blockOf), pieces };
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
