import { z } from 'zod';
import { runTool } from './run-tool.js';

// The document engine (owner decision 2026-12-19): Docling, a pinned Python library, run as one
// local process per window of pages by scripts/docling/convert.py. CPU only and offline; one
// window at a time keeps its memory bounded (measured 2.2 GB peak for 24 pages).

/** Pages per Docling process: the measured window that stays under the 3 GB budget. */
export const DOCLING_WINDOW = 24;
/** One window may take this long before it is given up (about 1 s a page on 4 CPUs). */
const WINDOW_TIMEOUT_MS = 15 * 60_000;

const BoxShape = z.object({ x0: z.number(), y0: z.number(), x1: z.number(), y1: z.number() });

const Cell = z.object({
  row: z.number().int(),
  col: z.number().int(),
  rowSpan: z.number().int(),
  colSpan: z.number().int(),
  text: z.string(),
  header: z.boolean(),
  box: BoxShape.nullable(),
});

const Base = { label: z.string(), page: z.number().int(), box: BoxShape };

const Item = z.discriminatedUnion('kind', [
  z.object({ ...Base, kind: z.literal('text'), text: z.string() }),
  z.object({ ...Base, kind: z.literal('picture') }),
  z.object({
    ...Base,
    kind: z.literal('table'),
    rows: z.number().int(),
    cols: z.number().int(),
    cells: z.array(Cell),
  }),
]);

const Window = z.object({
  pages: z.array(z.object({ page: z.number().int(), width: z.number(), height: z.number() })),
  items: z.array(Item),
});

export type DoclingItem = z.infer<typeof Item>;
export type DoclingTable = Extract<DoclingItem, { kind: 'table' }>;
export type DoclingDocument = z.infer<typeof Window>;

/** Where the engine lives: the Python with Docling installed and the converter script. */
export interface DoclingEngine {
  python: string;
  script: string;
}

export type ReadDocling = (
  file: string,
  range: { from: number; to: number },
) => Promise<DoclingDocument>;

/** The pages' items in reading order, window after window; page numbers are the file's own. */
export function doclingReader(engine: DoclingEngine): ReadDocling {
  return async (file, range) => {
    const all: DoclingDocument = { pages: [], items: [] };
    for (let from = range.from; from <= range.to; from += DOCLING_WINDOW) {
      const to = Math.min(range.to, from + DOCLING_WINDOW - 1);
      const args = [engine.script, file, String(from), String(to)];
      const out = await runTool(engine.python, args, WINDOW_TIMEOUT_MS);
      const window = Window.parse(JSON.parse(out.toString('utf8')));
      all.pages.push(...window.pages);
      all.items.push(...window.items);
    }
    return all;
  };
}
