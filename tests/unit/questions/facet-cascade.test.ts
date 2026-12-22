import { describe, expect, it } from 'vitest';
import {
  facetCascade,
  type FacetRow,
} from '../../../src/server/capabilities/questions/domain/facet-cascade.js';

// FLT-01: each dimension is counted below the picks above it; a pick never widens.
const row = (
  id: string,
  sourceId: string,
  editionYear: number | null,
  more: Partial<FacetRow> = {},
) =>
  ({
    id,
    sourceId,
    fileName: `${sourceId}.pdf`,
    editionYear,
    examYear: null,
    tags: [],
    ...more,
  }) as FacetRow;

const rows = [
  row('a', 'b22', 2022, { tags: ['sys', 'topic'], examYear: 2019 }),
  row('b', 'b22', 2022, { tags: ['other'] }),
  row('c', 'b24', 2024, { tags: ['sys'] }),
  row('d', 'notes', null),
];

describe('the filter cascade (FLT-01)', () => {
  it('offers every edition year, and the books of the chosen ones only', () => {
    const found = facetCascade(rows, { editionYears: [2024] });
    expect(found.editionYears).toEqual([
      { year: 2022, questions: 2 },
      { year: 2024, questions: 1 },
      { year: null, questions: 1 },
    ]);
    expect(found.books).toEqual([
      { id: 'b24', fileName: 'b24.pdf', editionYear: 2024, questions: 1 },
    ]);
  });

  it('counts exam years on the chosen books, and topics within the chosen systems', () => {
    const found = facetCascade(rows, { sourceIds: ['b22'], systemTagIds: ['sys'] });
    expect(found.examYears).toEqual([{ year: 2019, questions: 1 }]);
    expect(found.systems.get('sys')).toBe(1);
    expect(found.topics.get('other')).toBeUndefined();
    expect(found.topics.get('topic')).toBe(1);
    expect(found.untagged).toBe(0);
  });

  it('leaves nothing when a pick matches nothing, never everything', () => {
    const found = facetCascade(rows, { editionYears: [2024], sourceIds: ['b22'] });
    expect(found.examYears).toEqual([]);
    expect(found.systems.size).toBe(0);
    expect(found.untagged).toBe(0);
  });
});
