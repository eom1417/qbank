import { describe, expect, it } from 'vitest';
import type { MappedPage } from '../../../../src/contracts/document-map.js';
import {
  contradictionsOf,
  mergedPages,
} from '../../../../src/server/capabilities/sources/domain/document-map/merge.js';
import {
  aiSample,
  expandSample,
  scanExpansion,
  scanSample,
} from '../../../../src/server/capabilities/sources/domain/document-map/sampling.js';

// DEC-54 §3: the pages the map reads by OCR or shows the AI. Never every page; it grows only
// where the evidence differs, within its cap.

const page = (n: number, extra: Partial<MappedPage> = {}): MappedPage => ({
  ...{ page: n, kind: 'questions', columns: 1, reading: 'text', numbers: null },
  ...{ pictures: 0, tables: 0, by: 'local', evidence: 'read' },
  ...extra,
});

describe('the scan sample of a local map', () => {
  it('reads the beginning, middle and end of each scanned run, never the whole run', () => {
    const scanned = [...Array.from({ length: 20 }, (_, i) => i + 11), 40, 41];
    expect(scanSample(scanned)).toEqual([11, 21, 30, 40, 41]);
  });

  it('caps the sample however many runs the book has', () => {
    const runs = Array.from({ length: 30 }, (_, i) => i * 3 + 1);
    expect(scanSample(runs).length).toBeLessThanOrEqual(24);
  });

  it('reads between two sampled pages of a run only where they disagree', () => {
    const run = Array.from({ length: 20 }, (_, i) => i + 11);
    const same = new Map([
      [11, 'questions'],
      [21, 'questions'],
      [30, 'questions'],
    ]);
    expect(scanExpansion(run, same)).toEqual([]);
    const differ = new Map([...same, [30, 'answer_key']]);
    expect(scanExpansion(run, differ)).toEqual([25]);
    expect(scanExpansion(run, differ, 0)).toEqual([]);
  });
});

describe('the AI’s sample', () => {
  const book = Array.from({ length: 40 }, (_, i) =>
    page(i + 1, i >= 30 ? { reading: 'ocr', kind: i === 35 ? 'answer_key' : 'questions' } : {}),
  );

  it('shows the ends, the middle, answer pages and changes of layout, within its cap', () => {
    const sample = aiSample(book, 6);
    expect(sample).toEqual(expect.arrayContaining([1, 21, 40, 36]));
    expect(sample.length).toBeLessThanOrEqual(6);
    expect(aiSample(book, 2)).toHaveLength(2);
  });

  it('grows around a contradicted page, within the room left', () => {
    expect(expandSample(book, [10], [10], 4)).toEqual([9, 11]);
    expect(expandSample(book, [10, 11], [10], 1)).toEqual([9]);
  });
});

describe('the AI’s kinds merged into the local map', () => {
  it('places what the local map could not, never overrules a clear page, and says where it disagrees', () => {
    const local = [
      page(1),
      page(2, { kind: 'unknown' }),
      page(3, { kind: 'answer_key' }),
      page(4, { kind: 'unknown' }),
    ];
    const kinds = new Map([
      [2, 'explanations' as const],
      [3, 'questions' as const],
    ]);
    const hybrid = mergedPages(local, kinds, 'hybrid');
    expect(hybrid.map((p) => [p.kind, p.by])).toEqual([
      ['questions', 'local'],
      ['explanations', 'ai'],
      ['answer_key', 'local'],
      ['unknown', 'local'],
    ]);
    expect(contradictionsOf(local, kinds)).toEqual([3]);
    // AI first lends a shown page's kind to an unplaced page that looks the same.
    expect(mergedPages(local, kinds, 'ai')[3]).toMatchObject({ kind: 'explanations', by: 'ai' });
  });
});
