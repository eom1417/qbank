import { batches } from '../domain/triage/batch.js';
import type {
  AiFailure,
  AiProvider,
  StructuredRequest,
  StructuredResult,
} from '../../providers/index.js';

/** Failures worth one more try: a reply in the wrong shape, or a dropped connection. */
const PASSING = new Set(['invalid_output', 'unreachable']);
/** Failures a smaller request may not have: the request is split, never asked again as it is. */
const SPLITTING = new Set<AiFailure>(['invalid_output', 'too_large']);

/**
 * One triage request, asked again once when the model replied in the wrong shape or the
 * connection dropped; a refused key, an empty quota or a request too large is final as it is.
 */
export async function askBatch<T>(provider: AiProvider, request: StructuredRequest<T>) {
  const first = await provider.generate<T>(request);
  if (first.ok || !PASSING.has(first.failure)) return first;
  return provider.generate<T>(request);
}

export interface AskedPart<I, T> {
  part: readonly I[];
  /** The reply; null when the part is one question the AI could not take (see `left`). */
  reply: StructuredResult<T> | null;
  /** Why a single question was left as it was: its reply stayed unreadable, or it is too large. */
  left?: AiFailure;
}

const halves = <I>(items: readonly I[]) => {
  const middle = Math.ceil(items.length / 2);
  return [items.slice(0, middle), items.slice(middle)];
};

/**
 * Every AI request of QBank's question work goes through here (M41): a batch larger than the
 * provider takes is split before it is sent, and a batch whose reply stays in the wrong shape
 * (or that the host refused as too large) is asked again in halves, down to one question. One
 * question that still cannot be asked is left as it was (`reply: null`, with why), never cut
 * short, and never stops the whole file. Any other failure (a refused key, an empty quota)
 * stops at once; what was answered before stays.
 */
export async function askInParts<I, T>(
  provider: AiProvider,
  items: readonly I[],
  request: (part: readonly I[]) => StructuredRequest<T>,
): Promise<AskedPart<I, T>[]> {
  const whole = request(items);
  const tooLarge = provider.fits ? !provider.fits(whole) : false;
  const reply = tooLarge ? null : await askBatch<T>(provider, whole);
  if (reply && (reply.ok || !SPLITTING.has(reply.failure))) return [{ part: items, reply }];
  const why: AiFailure = reply && !reply.ok ? reply.failure : 'too_large';
  if (items.length === 1) return [{ part: items, reply: null, left: why }];
  const parts: AskedPart<I, T>[] = [];
  for (const half of halves(items)) parts.push(...(await askInParts(provider, half, request)));
  return parts;
}

/** A reply's entries, the first one per id: a repeated id is never applied or counted twice. */
export const firstById = <R extends { id: string }>(entries: readonly R[]): R[] => {
  const seen = new Set<string>();
  return entries.filter((entry) => !seen.has(entry.id) && seen.add(entry.id));
};

/**
 * Asks about every item, a batch at a time (`batches`, each split further when too large,
 * `askInParts`), and hands each answered part to `use`, which returns the part's items it used.
 * Only those count as answered, each once; an item the reply left out, named wrongly or twice
 * counts as left. Stops at the first failure that is not the part's own; what was used stays.
 */
export async function askAll<I, T>(
  provider: AiProvider,
  items: readonly I[],
  request: (part: readonly I[]) => StructuredRequest<T>,
  use: (part: readonly I[], value: T) => Promise<Iterable<I>>,
  size?: number,
): Promise<{ answered: number; left: number; failure: AiFailure | null }> {
  const tally = { answered: 0, left: 0, failure: null as AiFailure | null };
  for (const group of batches(items, size)) {
    for (const { part, reply } of await askInParts(provider, group, request)) {
      if (reply !== null && !reply.ok) return { ...tally, failure: reply.failure };
      const used = reply ? new Set(await use(part, reply.value)) : new Set<I>();
      const answered = part.filter((item) => used.has(item)).length;
      tally.answered += answered;
      tally.left += part.length - answered;
    }
  }
  return tally;
}
