import { describe, expect, it } from 'vitest';
import { jpegPdf } from '../../../src/web/capabilities/sources/xr/image-pdf.js';
import { isImportable } from '../../../src/web/capabilities/sources/xr/import-draft.js';
import { numberRanges } from '../../../src/web/platform/i18n/number-ranges.js';

describe('a picture sent as a one-page PDF', () => {
  const bytes = new Uint8Array([0xff, 0xd8, 0x00, 0xff, 0xd9]);
  const file = Buffer.from(jpegPdf({ bytes, width: 1000, height: 2000 }));
  const text = file.toString('latin1');

  it('holds the picture untouched on a page of its shape', () => {
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('/MediaBox [0 0 421.00 842.00]');
    expect(text).toContain('/Width 1000 /Height 2000');
    expect(file.includes(Buffer.from(bytes))).toBe(true);
  });

  it('says exactly where each object and the table are', () => {
    const table = Number(/startxref\n(\d+)/.exec(text)?.[1]);
    expect(text.slice(table, table + 4)).toBe('xref');
    const places = [...text.matchAll(/^(\d{10}) 00000 n/gm)].map((m) => Number(m[1]));
    expect(places.map((at) => text.slice(at, at + 7))).toEqual(
      [1, 2, 3, 4, 5].map((n) => `${n} 0 obj`),
    );
  });
});

describe('what the import takes', () => {
  it('takes PDFs and pictures of pages, and nothing else', () => {
    expect(['book.PDF', 'page.jpeg', 'scan.png', 'photo.HEIC'].every(isImportable)).toBe(true);
    expect(['notes.docx', 'pdf', 'image.svg'].some(isImportable)).toBe(false);
  });
});

describe('question numbers in a line', () => {
  it('joins neighbours and keeps the rest apart', () => {
    expect(numberRanges([3, 4, 5, 8])).toBe('3–5, 8');
    expect(numberRanges([2])).toBe('2');
  });
});
