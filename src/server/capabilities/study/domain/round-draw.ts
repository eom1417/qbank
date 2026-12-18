import { shuffled } from '../../exam-rules/index.js';

/**
 * A week's review set (M51, DEC-53): up to half of it from the questions members shared from
 * their flags (only those in the pool), the rest drawn at random from the pool.
 */
export function drawWeekly(
  poolIds: readonly string[],
  shared: readonly string[],
  size: number,
  random: () => number,
) {
  const inPool = new Set(poolIds);
  const contributed = shuffled(
    [...new Set(shared)].filter((id) => inPool.has(id)),
    random,
  ).slice(0, Math.floor(size / 2));
  const taken = new Set(contributed);
  const rest = shuffled(
    poolIds.filter((id) => !taken.has(id)),
    random,
  );
  return [...contributed, ...rest].slice(0, size);
}

/**
 * A month's assessment set (M51, DEC-53): questions none of the members has answered and not in
 * the round's weekly sets, at random; only when too few, the least-seen of the rest after them.
 */
export function drawMonthly(
  poolIds: readonly string[],
  past: { weekly: readonly string[]; seen: ReadonlyMap<string, number> },
  size: number,
  random: () => number,
) {
  const weekly = new Set(past.weekly);
  const isFresh = (id: string) => !weekly.has(id) && !past.seen.has(id);
  const fresh = shuffled(poolIds.filter(isFresh), random);
  if (fresh.length >= size) return fresh.slice(0, size);
  const seenCount = (id: string) => past.seen.get(id) ?? 0;
  const rest = shuffled(
    poolIds.filter((id) => !isFresh(id)),
    random,
  ).sort((a, b) => seenCount(a) - seenCount(b));
  return [...fresh, ...rest].slice(0, size);
}
