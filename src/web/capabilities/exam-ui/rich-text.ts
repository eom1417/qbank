/**
 * How a stored question text is laid out (DF-17, STU-02): each line its own paragraph, and a run
 * of two or more lines framed by "|" a table whose first row is the header. Every piece keeps
 * its offset in the raw stored string, so highlights count in the text as stored (STU-04).
 */

/** A run of displayed text and where it starts in the raw stored string. */
export interface Piece {
  start: number;
  text: string;
}

export type Block =
  { kind: 'paragraph'; piece: Piece } | { kind: 'table'; header: Piece[]; rows: Piece[][] };

/** A span of raw offsets, [start, end). */
export interface Span {
  start: number;
  end: number;
}

/** A piece cut where highlights begin and end; `marked` when a highlight covers it. */
export interface Segment extends Piece {
  marked: boolean;
}

/** The piece without its surrounding blanks, its start moved past the leading ones. */
function trimmed(start: number, text: string): Piece {
  const lead = text.length - text.trimStart().length;
  return { start: start + lead, text: text.trim() };
}

function linesOf(text: string, from: number): Piece[] {
  const lines: Piece[] = [];
  let start = from;
  for (const line of text.slice(from).split('\n')) {
    lines.push({ start, text: line });
    start += line.length + 1;
  }
  return lines;
}

const isTableLine = (line: string) => {
  const framed = line.trim();
  return framed.length >= 2 && framed.startsWith('|') && framed.endsWith('|');
};

/** The cells between the frame's bars, each trimmed with its raw offset. */
function cellsOf(line: Piece): Piece[] {
  const bars = [...line.text].flatMap((char, at) => (char === '|' ? [at] : []));
  return bars.slice(1).map((bar, at) => {
    const after = (bars[at] ?? 0) + 1;
    return trimmed(line.start + after, line.text.slice(after, bar));
  });
}

/** A Markdown rule row ("|---|:--:|") only separates the header; it is not shown. */
const isRule = (cells: Piece[]) => cells.every((cell) => /^:?-{3,}:?$/.test(cell.text));

function tableOf(lines: Piece[]): Block {
  const [header = [], ...rows] = lines.map(cellsOf).filter((cells) => !isRule(cells));
  return { kind: 'table', header, rows };
}

/**
 * The blocks of a stored text, from `from` on (an option's text past a repeated letter). With
 * `tables` false (an option's line), framed lines stay text.
 */
export function parseRichText(text: string, options: { from?: number; tables?: boolean } = {}) {
  const blocks: Block[] = [];
  let run: Piece[] = [];
  const flush = () => {
    if (run.length >= 2) blocks.push(tableOf(run));
    else
      for (const line of run)
        blocks.push({ kind: 'paragraph', piece: trimmed(line.start, line.text) });
    run = [];
  };
  for (const line of linesOf(text, options.from ?? 0)) {
    if ((options.tables ?? true) && isTableLine(line.text)) {
      run.push(line);
      continue;
    }
    flush();
    if (line.text.trim() !== '')
      blocks.push({ kind: 'paragraph', piece: trimmed(line.start, line.text) });
  }
  flush();
  return blocks;
}

/** The piece cut at every highlight edge inside it, each part marked or not. */
export function segmentsOf(piece: Piece, spans: readonly Span[]): Segment[] {
  const end = piece.start + piece.text.length;
  const inside = (at: number) => at > piece.start && at < end;
  const edges = spans.flatMap((s) => [s.start, s.end]).filter(inside);
  const cuts = [...new Set([piece.start, ...edges, end])].sort((a, b) => a - b);
  return cuts.slice(0, -1).map((at, i) => {
    const next = cuts[i + 1] ?? end;
    const marked = spans.some((s) => s.start <= at && s.end >= next);
    return { start: at, text: piece.text.slice(at - piece.start, next - piece.start), marked };
  });
}

/** The highlight under a raw offset of one field, if any (a tap removes that one). */
export function highlightAt<T extends Span & { field: string }>(
  highlights: readonly T[],
  field: string,
  offset: number,
): T | undefined {
  return highlights.find((h) => h.field === field && h.start <= offset && offset < h.end);
}

/**
 * Where an option's own words start: past a letter the text repeats from its label ("A. A. x"
 * shows "x" after the bold "A."). The option's identity is its letter, never this text.
 */
export function optionTextStart(option: { letter: string; label: string; text: string }) {
  const label = option.label.trim();
  const repeats = [label, `${option.letter}.`, `${option.letter})`].filter(Boolean);
  const found = repeats.find((prefix) => option.text.startsWith(`${prefix} `));
  if (!found) return 0;
  return option.text.length - option.text.slice(found.length).trimStart().length;
}
