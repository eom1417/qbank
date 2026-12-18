import { describe, expect, it } from 'vitest';
import type { Raster } from '../../../src/server/capabilities/sources/domain/answer-marks.js';
import type { PageText, PageWord } from '../../../src/server/capabilities/sources/domain/page.js';
import { questionsFromPages } from '../../../src/server/capabilities/sources/use-cases/extract-questions.js';

// M51: a book's section title printed large between one section's last explanation and the next
// section's first question ("Spring" in a 24pt font) is a heading, not more of that explanation.
const blank: Raster = {
  width: 600,
  height: 800,
  scale: 1,
  pixels: new Uint8Array(600 * 800).fill(255),
};

function line(text: string, y: number, height = 12): PageWord[] {
  let x = 36;
  return text.split(' ').map((word) => {
    const box = { x0: x, y0: y, x1: x + word.length * height * 0.45, y1: y + height };
    x = box.x1 + 3;
    return { text: word, box, font: 'Calibri' };
  });
}

function book(title: string, titleHeight: number): PageText {
  const rows: [string, number?][] = [
    ['Question: 1'],
    ['Which marker rises first after the change in this child?'],
    ['A.alpha'],
    ['B.beta'],
    ['Correct Answer: A'],
    ['Alpha rises first because it answers the change before any other marker.'],
    ['The others follow it within days and settle again once the change is over.'],
    [title, titleHeight],
    ['Question: 1'],
    ['Which marker falls last after the change in this child?'],
    ['A.gamma'],
    ['B.delta'],
    ['Correct Answer: B'],
    ['Delta falls last because it waits for the other markers to settle first.'],
  ];
  let y = 40;
  const words = rows.flatMap(([text, height = 12]) => {
    const placed = line(text, y, height);
    y += height + 10;
    return placed;
  });
  return { page: 1, width: 600, height: 800, visual: true, words };
}

const explanationsOf = async (page: PageText) =>
  (await questionsFromPages('book.pdf', [page], async () => blank)).map((q) => q.explanation);

describe('a section title between two questions (M51)', () => {
  it('is left out of the explanation before it', async () => {
    expect(await explanationsOf(book('Spring', 24))).toEqual([
      'Alpha rises first because it answers the change before any other marker. The others follow it within days and settle again once the change is over.',
      'Delta falls last because it waits for the other markers to settle first.',
    ]);
  });

  it('keeps a last explanation line in the body size as explanation', async () => {
    const [first] = await explanationsOf(book('Spring', 12));
    expect(first).toMatch(/is over\. Spring$/);
  });
});
