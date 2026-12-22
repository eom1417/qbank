import type { TagResponse } from '../../../../../contracts/library.js';

export interface TreeRow {
  tag: TagResponse;
  depth: number;
  /** Unique per row: the path from the top (a classification with two parents shows twice). */
  key: string;
}

/**
 * The classification tree as indented rows: each classification under every parent it has, the
 * ones without a known parent at the top. A loop in old data never repeats endlessly.
 */
export function treeRows(tags: readonly TagResponse[]): TreeRow[] {
  const known = new Set(tags.map((tag) => tag.id));
  const top = tags.filter((tag) => !tag.parentIds.some((id) => known.has(id)));
  const below = (path: readonly string[], depth: number, level: readonly TagResponse[]) =>
    level.flatMap((tag): TreeRow[] => {
      if (path.includes(tag.id)) return [];
      const here = [...path, tag.id];
      const children = tags.filter((child) => child.parentIds.includes(tag.id));
      return [{ tag, depth, key: here.join('/') }, ...below(here, depth + 1, children)];
    });
  return below([], 0, top);
}
