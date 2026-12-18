/** Bank → chapter → topic, plus account-wide tags. Questions may stay unclassified (FR-03-003). */
interface Topic {
  id: string;
  name: string;
}

export interface Chapter {
  id: string;
  name: string;
  position: number;
  topics: Topic[];
}

export interface Tag {
  id: string;
  name: string;
}

/**
 * Whether giving `id` these parents would put it under itself (M51): a classification can never
 * be its own ancestor, however many levels apart.
 */
export function createsCycle(
  tags: readonly { id: string; parentIds: readonly string[] }[],
  id: string,
  parentIds: readonly string[],
): boolean {
  const parents = new Map(tags.map((tag) => [tag.id, tag.parentIds]));
  const seen = new Set<string>();
  const open = [...parentIds];
  for (let next = open.pop(); next !== undefined; next = open.pop()) {
    if (next === id) return true;
    if (seen.has(next)) continue;
    seen.add(next);
    open.push(...(parents.get(next) ?? []));
  }
  return false;
}

/** Chapters keep the order they were added in; a new one goes last. */
export const nextPosition = (chapters: readonly Pick<Chapter, 'position'>[]): number =>
  chapters.reduce((max, chapter) => Math.max(max, chapter.position), 0) + 1;
