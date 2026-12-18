import type { Survey } from '../domain/document-map/local-map.js';
import type { Box, PageText } from '../domain/page.js';
import { placeImages } from '../domain/pipeline/filler.js';
import { isScanPage, MIN_LAYER_WORDS } from './pipeline-units.js';
import { placedImages, type PlacedImage } from './placed-images.js';
import { readTextLayer, type PageRange } from './readers.js';

// DEC-54 §3.1: the survey, the first read of a file and part of mapping. One text-layer read of
// the range (kept as the pages' readings) and where its pictures are drawn. No OCR, no roles.

/** The range's text layer, its content pictures, and which pages are scans. */
export async function surveyFile(file: string, range: PageRange): Promise<Survey> {
  const pages: PageText[] = await readTextLayer(file, range).catch(() => []);
  const placed = await placedImages(
    file,
    pages.map((page) => page.page),
  ).catch(() => new Map<number, PlacedImage[]>());
  const pictures = new Map<number, Box[]>();
  const scanned = new Set<number>();
  for (const page of pages) {
    const images = placed.get(page.page) ?? [];
    const placements = placeImages(page, images);
    const content = images.filter((image) => placements.get(image) === 'content');
    pictures.set(
      page.page,
      content.map((image) => image.box),
    );
    if (page.words.length < MIN_LAYER_WORDS && isScanPage(page, images)) scanned.add(page.page);
  }
  return { pages, pictures, scanned, sampled: new Set() };
}
