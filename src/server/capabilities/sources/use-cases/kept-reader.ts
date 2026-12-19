// The kept readings as the detection's lines reader (DEC-54 §5), with the document engine
// (Docling, owner decision 2026-12-19) over the same pages when it is installed.
import { buildUnits } from '../adapters/pipeline-units.js';
import type { LinesReader } from '../detection/lines/read-lines.js';
import type { PageText } from '../domain/page.js';
import type { DoclingDocument, ReadDocling } from '../adapters/docling.js';
import type { PageReading } from '../domain/screening.js';

/** What the reader needs of the pipeline's input. */
interface KeptInput {
  readings: ReadonlyMap<number, PageReading>;
  sourcePages?: PageText[];
  engine?: ReadDocling;
}

/** The engine's reading of each input's file, made once: a second detection pass reuses it. */
const engineReads = new WeakMap<KeptInput, Promise<DoclingDocument>>();

function engineOnce(input: KeptInput, read: ReadDocling): NonNullable<LinesReader['engine']> {
  return (file, kept) => {
    const span = {
      from: Math.min(...kept.map((page) => page.page)),
      to: Math.max(...kept.map((page) => page.page)),
    };
    const done = engineReads.get(input) ?? read(file, span);
    engineReads.set(input, done);
    return done;
  };
}

/**
 * The kept readings as the detection's lines: the survey's and the reading stage's words, never
 * read again, with figures on settled text pages kept as pictures (DEC-54 §5).
 */
export function keptReader(input: KeptInput, readPicture: (page: number) => boolean): LinesReader {
  const pages = input.sourcePages ?? [];
  const scanned = new Set(
    [...input.readings].filter(([, read]) => read.reading === 'ocr').map(([page]) => page),
  );
  const options = { pages, scanned, readPicture };
  return {
    units: (file) => buildUnits(file, options),
    pages: async () => pages,
    ...(input.engine && pages.length > 0 ? { engine: engineOnce(input, input.engine) } : {}),
  };
}
