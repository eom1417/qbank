import { describe, expect, it } from 'vitest';
import { DocumentMap, type MappedPage } from '../../../../src/contracts/document-map.js';
import { kindOf } from '../../../../src/server/capabilities/sources/domain/document-map/local-map.js';
import {
  contradictionsOf,
  mergedPages,
} from '../../../../src/server/capabilities/sources/domain/document-map/merge.js';
import {
  expandSample,
  samplePages,
} from '../../../../src/server/capabilities/sources/domain/document-map/sampling.js';
import { mapOf } from '../../../../src/server/capabilities/sources/domain/document-map/sections.js';

// B (DEC-49): one advisory map whatever made it; nothing it cannot place is dropped.
const page = (n: number, extra: Partial<MappedPage> = {}): MappedPage => ({
  ...{ page: n, kind: 'questions', columns: 1, reading: 'text', numbers: null },
  ...{ pictures: 0, tables: 0, by: 'local' },
  ...extra,
});

describe('a page’s kind from its lines', () => {
  it('follows the lines’ majority, and says mixed or unknown rather than guess', () => {
    expect(kindOf(['label', 'stem', 'option', 'option', 'filler'], 5, 0)).toBe('questions');
    expect(kindOf(['key_table', 'key_table', 'key_table', 'heading'], 9, 0)).toBe('answer_key');
    expect(kindOf(['explanation', 'explanation', 'stem', 'option'], 4, 0)).toBe('mixed');
    expect(kindOf(['heading'], 1, 0)).toBe('cover');
    expect(kindOf(['heading'], 30, 0)).toBe('unknown');
    expect(kindOf(['filler'], 3, 0)).toBe('blank');
    expect(kindOf([], 3, 2)).toBe('unknown');
  });
});

describe('the map’s sections and unplaced pages', () => {
  it('starts a new section where a chapter’s numbering starts again, and lists unplaced pages', () => {
    const pages = [
      page(1, { numbers: { first: 1, last: 10 } }),
      page(2, { numbers: { first: 11, last: 20 } }),
      page(3, { kind: 'answer_key' }),
      page(4, { numbers: { first: 1, last: 8 } }),
      page(5, { kind: 'unknown', reading: 'none', pictures: 1 }),
    ];
    const map = mapOf('local', pages, { sampled: [], contradictions: [] });
    expect(map.sections.map((s) => [s.kind, s.from, s.to, s.restarts])).toEqual([
      ['questions', 1, 2, false],
      ['answer_key', 3, 3, false],
      ['questions', 4, 4, true],
      ['unknown', 5, 5, false],
    ]);
    expect(map.unmapped).toEqual([{ page: 5, reason: 'no_text' }]);
    expect(DocumentMap.safeParse(map).success).toBe(true);
  });
});

describe('the adaptive sample', () => {
  const book = Array.from({ length: 40 }, (_, i) =>
    page(i + 1, i >= 30 ? { reading: 'ocr', kind: i === 35 ? 'unknown' : 'questions' } : {}),
  );

  it('asks nothing locally, only unsure pages and layout changes in hybrid', () => {
    expect(samplePages(book, 'local')).toEqual([]);
    expect(samplePages(book, 'hybrid')).toEqual([1, 31, 36]);
    const sure = book.map((p) => ({ ...p, kind: 'questions' as const }));
    expect(samplePages(sure, 'hybrid')).toEqual([]);
  });

  it('spreads AI first over the book within its cap, never every page', () => {
    const sample = samplePages(book, 'ai');
    expect(sample.length).toBeLessThanOrEqual(12);
    expect(sample).toEqual(expect.arrayContaining([1, 31]));
    expect(sample.some((n) => n > 20 && n < 31)).toBe(true);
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
