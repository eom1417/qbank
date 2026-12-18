import type { Survey } from '../../src/server/capabilities/sources/domain/document-map/local-map.js';
import type { PageText } from '../../src/server/capabilities/sources/domain/page.js';

// DEC-54 fixtures: pages of text as a text layer gives them, and the survey of such pages.

/** A page of text: one line per entry, stacked down the page. */
export function textPage(page: number, lines: readonly string[]): PageText {
  const words = lines.flatMap((line, row) =>
    line.split(' ').map((text, column) => {
      const [x0, y0] = [40 + column * 40, 40 + row * 20];
      return { text, box: { x0, y0, x1: x0 + 35, y1: y0 + 12 }, font: null };
    }),
  );
  return { page, width: 612, height: 792, words };
}

/** The survey of these text pages: no pictures, nothing scanned. */
export const surveyOf = (pages: PageText[]): Survey => ({
  pages,
  pictures: new Map(),
  scanned: new Set(),
  sampled: new Set(),
});
