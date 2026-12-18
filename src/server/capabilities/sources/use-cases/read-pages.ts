import type { SourceLanguage } from '../../../../contracts/sources.js';
import type { JobRow, PageRow, SourceRow } from '../adapters/import-repository.js';
import { readScan, readTextLayer } from '../adapters/readers.js';
import type { PageText } from '../domain/page.js';
import { hasUnreadableText, repairWithOcr } from '../domain/repair.js';
import type { SourcesDeps } from './deps.js';

// Stage 1 of an import: each page of the range read once and kept as a checkpoint (M4.7), the
// survey's text layer reused when the map was made first (DEC-54).

/** A page with fewer words than this has no usable text layer: it is read as a scan. */
const MIN_TEXT_WORDS = 6;
/** OCR that finds fewer words than this could not read the page: it is reported, not guessed. */
const MIN_OCR_WORDS = 3;
/** How long a worker owns a job between heartbeats; a crashed worker's job is taken again. */
export const LEASE_MS = 10 * 60_000;

type PageResult = Pick<PageRow, 'status' | 'reading' | 'warning'> & { page: PageText };

/** Reads one page: its text layer, or OCR when it is a scan (FR-05-001), never a guess (FR-23-002). */
async function readPage(
  file: string,
  pageNo: number,
  text: PageText | undefined,
  language: SourceLanguage,
): Promise<PageResult> {
  if (text && text.words.length >= MIN_TEXT_WORDS) {
    const page = hasUnreadableText(text)
      ? repairWithOcr(text, await readScan(file, pageNo, language))
      : text;
    return { status: 'done', reading: 'text', warning: null, page };
  }
  const page = await readScan(file, pageNo, language);
  if (page.words.length < MIN_OCR_WORDS)
    return { status: 'unreadable', reading: 'ocr', warning: 'unreadable_page', page };
  return { status: 'done', reading: 'ocr', warning: 'ocr', page };
}

export const heartbeat = (deps: SourcesDeps) => ({
  updated_at: deps.clock.now(),
  locked_until: new Date(deps.clock.now().getTime() + LEASE_MS),
});

/** Stage 1: every page of the range not read yet, with a checkpoint after each (M4.7). */
export async function readPages(
  deps: SourcesDeps,
  job: JobRow,
  source: SourceRow,
  { file, surveyed }: { file: string; surveyed: PageText[] | null },
) {
  const done = new Set((await deps.imports.pages(job.id)).map((page) => page.page_no));
  const range = { from: source.page_from, to: source.page_to };
  const textLayer = surveyed ?? (await readTextLayer(file, range).catch(() => [] as PageText[]));
  const textOf = new Map(textLayer.map((page) => [page.page, page]));
  for (let pageNo = range.from; pageNo <= range.to; pageNo++) {
    if (done.has(pageNo)) continue;
    const result = await readPage(file, pageNo, textOf.get(pageNo), source.language).catch(
      (): PageResult => ({
        status: 'failed',
        reading: 'text',
        warning: 'read_failed',
        page: { page: pageNo, width: 0, height: 0, words: [] },
      }),
    );
    const { page, ...checkpoint } = result;
    await deps.imports.savePage({
      job_id: job.id,
      page_no: pageNo,
      ...checkpoint,
      content: JSON.stringify(page),
    });
    await deps.imports.update(job.id, {
      pages_done: await deps.imports.countPages(job.id),
      ...heartbeat(deps),
    });
  }
}
