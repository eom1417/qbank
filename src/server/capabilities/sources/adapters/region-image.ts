import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pageLines } from '../domain/lines.js';
import type { Box, PageText, PageWord } from '../domain/page.js';
import { parsePpm, type RgbImage } from '../domain/pipeline/rgb-image.js';
import { parseTesseractTsv } from './readers.js';
import { runTesseract } from './ocr-tool.js';
import { readBytes, runTool, withTempDir } from './run-tool.js';

/** Regions are rendered at up to this resolution (OCR of small pasted text needs it)… */
const REGION_DPI = 300;
/** …and smaller when that would pass this many pixels on the longest side. */
const MAX_SIDE = 2400;

/** One OCR of a region may take this long; a slower one is given up (and retried smaller). */
const OCR_TIMEOUT_MS = 90_000;
/** Tesseract refuses images smaller than this (pixels); such a mark has no words anyway. */
const MIN_OCR_PIXELS = 12;
/** A second reading is sharper, as one block of text (Tesseract page segmentation mode 6). */
const SECOND_DPI = 400;
const SINGLE_BLOCK = 6;

/** How one Tesseract run reads a region. */
interface OcrRun {
  psm?: number;
  timeoutMs: number;
}

interface RegionOcr {
  /** Words in PDF points of the page (not of the region). */
  words: PageWord[];
  /** Mean Tesseract word confidence, 0–100; 0 without words. */
  confidence: number;
  /** The words as reading lines, one per row. */
  text: string;
}

/** The resolution a region is rendered at: sharp, but never a huge bitmap. */
function regionDpi(box: Box, ceiling = REGION_DPI): number {
  const longest = Math.max(1, box.x1 - box.x0, box.y1 - box.y0);
  return Math.max(24, Math.min(ceiling, Math.floor((MAX_SIDE * 72) / longest)));
}

/** Mean confidence of the word rows (level 5) of Tesseract TSV that hold text. */
function meanConfidence(tsv: string): number {
  const scores = tsv
    .split('\n')
    .map((row) => row.split('\t'))
    .filter((cells) => cells[0] === '5' && (cells[11] ?? '').trim() !== '')
    .map((cells) => Number(cells[10]))
    .filter((score) => Number.isFinite(score) && score >= 0);
  return scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
}

/** Shifts words read inside a region to page coordinates. */
const onPage = (word: PageWord, box: Box): PageWord => ({
  ...word,
  box: {
    x0: word.box.x0 + box.x0,
    y0: word.box.y0 + box.y0,
    x1: word.box.x1 + box.x0,
    y1: word.box.y1 + box.y0,
  },
});

const ppm = (image: RgbImage) =>
  Buffer.concat([Buffer.from(`P6\n${image.width} ${image.height}\n255\n`, 'ascii'), image.data]);

/**
 * Reads a rendered region with Tesseract (English and Arabic). `box` is where the region sits
 * on the page and `dpi` the resolution it was rendered at.
 */
function ocrImage(
  image: RgbImage,
  page: number,
  box: Box,
  dpi: number,
  { psm, timeoutMs }: OcrRun,
): Promise<RegionOcr> {
  return withTempDir(async (dir) => {
    const path = join(dir, 'region.ppm');
    await writeFile(path, ppm(image));
    const mode = psm ? ['--psm', String(psm)] : [];
    const args = [path, 'stdout', '-l', 'eng+ara', ...mode, 'tsv'];
    const tsv = (await runTesseract(args, timeoutMs)).toString();
    const local = parseTesseractTsv(tsv, dpi);
    const size = { page, width: box.x1 - box.x0, height: box.y1 - box.y0 };
    const text = pageLines({ ...size, words: local }, null)
      .map((line) => line.text)
      .join('\n');
    return { words: local.map((word) => onPage(word, box)), confidence: meanConfidence(tsv), text };
  });
}

/** Renders only `box` of `page` as RGB with poppler (`pdftoppm`, PPM by default), never the whole page. */
export function renderRegion(file: string, page: number, box: Box, dpi: number): Promise<RgbImage> {
  const px = (points: number) => String(Math.max(1, Math.round((points * dpi) / 72)));
  const area = ['-x', px(box.x0), '-y', px(box.y0), '-W', px(box.x1 - box.x0)];
  const args = [...area, '-H', px(box.y1 - box.y0), '-r', String(dpi)];
  return withTempDir(async (dir) => {
    const root = join(dir, 'region');
    const pages = ['-f', String(page), '-l', String(page)];
    await runTool('pdftoppm', ['-singlefile', ...pages, ...args, file, root]);
    return parsePpm(await readBytes(`${root}.ppm`));
  });
}

const NO_WORDS: RegionOcr = { words: [], confidence: 0, text: '' };

export interface RegionReading {
  /** The rendering the words were read from; null when the region could not be rendered. */
  image: RgbImage | null;
  /** The rendering's resolution. */
  dpi: number;
  ocr: RegionOcr;
  /** Rendering or OCR failed twice: the region's text is unknown. */
  unreadable: boolean;
  /** Only the coarser retry, or only the first of two readings, succeeded. */
  reduced: boolean;
}

async function readAt(file: string, page: number, box: Box, dpi: number, run: OcrRun) {
  const image = await renderRegion(file, page, box, dpi);
  const readable = image.width >= MIN_OCR_PIXELS && image.height >= MIN_OCR_PIXELS;
  const ocr = readable ? await ocrImage(image, page, box, dpi, run) : NO_WORDS;
  return { image, dpi, ocr, unreadable: false, reduced: false };
}

/** What a caller says about a first reading: worth a second one, and which reading is better. */
export interface SecondReading {
  wanted(words: readonly PageWord[]): boolean;
  score(words: readonly PageWord[]): number;
}

/**
 * Renders and reads a region. A failed or slow reading is tried once more at half the
 * resolution, then given up: the region is unreadable, never a failed file. When `second`
 * wants it, the region is read again sharper as one block and the better reading is kept. A
 * reading that is not the one asked for says so (`reduced`).
 */
export async function readRegion(
  file: string,
  page: number,
  box: Box,
  second?: SecondReading,
  timeoutMs = OCR_TIMEOUT_MS,
): Promise<RegionReading> {
  const dpi = regionDpi(box);
  const coarser = Math.max(24, Math.floor(dpi / 2));
  const first = await readAt(file, page, box, dpi, { timeoutMs }).catch(() =>
    readAt(file, page, box, coarser, { timeoutMs }).then(
      (read) => ({ ...read, reduced: true }),
      () => null,
    ),
  );
  if (!first) return { image: null, dpi, ocr: NO_WORDS, unreadable: true, reduced: false };
  if (!second?.wanted(first.ocr.words)) return first;
  const block = { psm: SINGLE_BLOCK, timeoutMs };
  const sharp = await readAt(file, page, box, regionDpi(box, SECOND_DPI), block).catch(() => null);
  if (!sharp) return { ...first, reduced: true };
  const better = second.score(sharp.ocr.words) > second.score(first.ocr.words);
  return better ? { ...first, ocr: sharp.ocr } : first;
}

/** Whole-page colour rendering shared by detection and picture placement. */
export const renderColourPage = (file: string, page: PageText, dpi: number) =>
  renderRegion(file, page.page, { x0: 0, y0: 0, x1: page.width, y1: page.height }, dpi);
