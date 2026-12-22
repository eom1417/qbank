import { describe, expect, it } from 'vitest';
import type { FacetsResponse } from '../../../src/contracts/study-facets.js';
import {
  facetScopeOf,
  keepOffered,
  NO_PICKS,
} from '../../../src/web/capabilities/study/scope-facets.js';
import { editionYearOf } from '../../../src/server/capabilities/sources/domain/edition-year.js';

const facets = (years: (number | null)[], books: [string, number | null][]): FacetsResponse => ({
  editionYears: years.map((year) => ({ year, questions: 1 })),
  books: books.map(([id, editionYear]) => ({
    id,
    fileName: `${id}.pdf`,
    editionYear,
    questions: 1,
  })),
  examYears: [],
  tags: [],
  untagged: 0,
});
const ALL = facets(
  [2022, 2024, null],
  [
    ['p22', 2022],
    ['p24', 2024],
    ['notes', null],
  ],
);

describe('the scope the server is asked for (FLT-01)', () => {
  it('sends the edition and exam years as their own dimensions, never a book list', () => {
    const picks = { ...NO_PICKS, years: [2024, 'none' as const], examYears: [2019] };
    expect(facetScopeOf(['b'], picks)).toEqual({
      bankIds: ['b'],
      editionYears: [2024, null],
      examYears: [2019],
    });
    expect(facetScopeOf([], picks)).toBeNull();
  });
});

describe('stale picks (Incident C, FLT-03)', () => {
  it('removes the 2022 book once the server offers only 2024 books, and names it', () => {
    const picks = { ...NO_PICKS, years: [2024], sourceIds: ['p22'] };
    const only2024 = facets([2022, 2024, null], [['p24', 2024]]);
    const next = keepOffered(picks, only2024);
    expect(next.picks.sourceIds).toEqual([]);
    expect(next.picks.years).toEqual([2024]);
    expect(next.dropped).toEqual(['p22']);
  });

  it('keeps the very same picks when everything is still offered', () => {
    const picks = { ...NO_PICKS, years: [2022, 'none' as const], sourceIds: ['p22'] };
    expect(keepOffered(picks, ALL).picks).toBe(picks);
  });
});

describe('the edition year a file name proposes (M42)', () => {
  it('reads one year, and none when there are several or none', () => {
    expect(editionYearOf('PREP 2022.pdf')).toBe(2022);
    expect(editionYearOf('PREP 2025 (2).pdf')).toBe(2025);
    expect(editionYearOf('PREP_2021-2023.pdf')).toBeNull();
    expect(editionYearOf('Cardiology -0pkzel4x.pdf')).toBeNull();
    expect(editionYearOf('scan20221.pdf')).toBeNull();
  });
});
