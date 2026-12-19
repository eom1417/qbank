import type { DoclingDocument } from '../../adapters/docling.js';
import { buildUnits, inParallel, scanText, type FileUnits } from '../../adapters/pipeline-units.js';
import { readByOcr, readTextLayer } from '../../adapters/readers.js';
import { bodyFontFamilies } from '../../domain/lines.js';
import type { PageText } from '../../domain/page.js';
import { hasUnreadableText, repairWithOcr } from '../../domain/repair.js';
import { virtualText } from '../../domain/pipeline/virtual-text.js';
import type { Unit } from '../../domain/pipeline/units.js';
import type { FileLines, Line } from '../contract.js';
import { doclingPageLines, runningTexts } from './docling-lines.js';
import { measureLayout } from './layout.js';
import { pageDrafts, type DraftLine, type PageInput } from './page-lines.js';

// M39 step 2 (plan §3): every word of the file in exactly one line, in reading order. The same
// path for any file: no file type or name decides anything here.

/** What step 2 reads a file with; the bench may pass cached units and pages. */
export interface LinesReader {
  units(file: string): Promise<FileUnits>;
  /** The page's own words: its text layer, or OCR for a scanned page. */
  pages(file: string, units: FileUnits): Promise<PageText[]>;
  /** The document engine's blocks for the file's text pages, when the engine is installed. */
  engine?(file: string, pages: readonly PageText[]): Promise<DoclingDocument>;
}

const scannedPages = (units: FileUnits) =>
  new Set(units.pages.filter((page) => page.scanned).map((page) => page.size.page));

export const defaultLinesReader: LinesReader = {
  units: buildUnits,
  pages: async (file, units) => {
    const scanned = scannedPages(units);
    return inParallel(await readTextLayer(file), async (page) => {
      if (scanned.has(page.page)) return scanText(file, page);
      return hasUnreadableText(page) ? repairWithOcr(page, await readByOcr(file, page.page)) : page;
    });
  },
};

const toLine = (draft: DraftLine, id: number): Line => ({
  id,
  page: draft.line.page,
  box: draft.line.box,
  text: draft.line.text,
  words: draft.line.words,
  source: draft.source,
  unitId: draft.unitId,
  rtl: draft.line.rtl,
  confidence: draft.confidence,
  deviceNote: draft.deviceNote,
  ...(draft.block ? { block: draft.block } : {}),
  ...(draft.furniture ? { furniture: true } : {}),
});

/** A text page as the engine read it (its own pictures' lines kept), else the page reading. */
function engineDrafts(input: PageInput, doc: DoclingDocument | null, running: Set<string>) {
  const drafts = pageDrafts(input);
  if (!doc || input.units?.scanned) return drafts;
  const items = doc.items.filter((item) => item.page === input.text.page);
  const pictures = drafts.filter((draft) => draft.source === 'picture');
  const notes = drafts.filter((draft) => draft.source !== 'picture' && draft.deviceNote);
  const lines = doclingPageLines(input.text, items, running, pictures, notes);
  return lines ? inUnits(lines, input.units?.units ?? []) : drafts;
}

/**
 * Each engine line named after the page unit that holds it, so pictures keep their place in
 * the reading order between the units around them (the M34 placement reads unit order).
 */
function inUnits(drafts: DraftLine[], units: readonly Unit[]): DraftLine[] {
  const text = units.filter((unit) => unit.kind !== 'image');
  return drafts.map((draft) => {
    if (draft.source !== 'text') return draft;
    const x = (draft.line.box.x0 + draft.line.box.x1) / 2;
    const y = (draft.line.box.y0 + draft.line.box.y1) / 2;
    const unit = text.find((u) => x >= u.box.x0 && x <= u.box.x1 && y >= u.box.y0 && y <= u.box.y1);
    return unit ? { ...draft, unitId: unit.id } : draft;
  });
}

/** The file's lines from its units and pages (pure: the tests and the bench call it). */
export function linesOf(
  units: FileUnits,
  pages: readonly PageText[],
  doc: DoclingDocument | null = null,
): FileLines {
  const scanned = scannedPages(units);
  const body = bodyFontFamilies(pages.filter((page) => !scanned.has(page.page)));
  const { covers } = virtualText(units.pages, [], []);
  const byPage = new Map(units.pages.map((page) => [page.size.page, page]));
  const ordered = [...pages].sort((a, b) => a.page - b.page);
  const running = doc ? runningTexts(doc) : new Set<string>();
  const lines = ordered
    .flatMap((text) =>
      engineDrafts({ text, units: byPage.get(text.page) ?? null, body, covers }, doc, running),
    )
    .map(toLine);
  return { lines, units, pages: ordered, layout: measureLayout(lines) };
}

export async function readLines(
  fileName: string,
  reader: LinesReader = defaultLinesReader,
): Promise<FileLines> {
  const units = await reader.units(fileName);
  const pages = await reader.pages(fileName, units);
  const doc = reader.engine ? await reader.engine(fileName, pages) : null;
  return linesOf(units, pages, doc);
}
