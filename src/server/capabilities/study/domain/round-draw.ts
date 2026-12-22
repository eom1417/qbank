import { shuffled } from '../../exam-rules/index.js';

/**
 * A week's review or exam set (DEC-67, RND-01/02): exactly the questions the sharing members
 * gave (each once, only those of the round's ready questions), in the pool's order; never
 * filled at random. Empty when they gave none.
 */
export function unionInPool(poolIds: readonly string[], given: readonly string[]) {
  const wanted = new Set(given);
  return poolIds.filter((id) => wanted.has(id));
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
