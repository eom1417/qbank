import { useCallback } from 'react';
import type { TagResponse } from '../../../../../contracts/library.js';
import { useQuery } from '../../../../platform/api/use-query.js';
import { fetchTagCounts, fetchTags } from '../../taxonomy-api.js';

export interface ClassificationData {
  tags: readonly TagResponse[];
  /** Questions per classification id; a missing id has none. */
  counts: ReadonlyMap<string, number>;
  unclassified: number;
}

async function load(): Promise<ClassificationData> {
  const [list, counts] = await Promise.all([fetchTags(), fetchTagCounts()]);
  return {
    tags: list.tags,
    counts: new Map(counts.tags.map((row) => [row.id, row.questions])),
    unclassified: counts.unclassified,
  };
}

/** The owner's classifications with their question counts, read together (S-09). */
export const useClassification = () => useQuery(useCallback(load, []));
