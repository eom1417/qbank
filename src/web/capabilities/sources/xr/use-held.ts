import type { ReviewItem } from '../../../../contracts/review.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { fetchBanks } from '../../library/api.js';
import { fetchQueue } from '../../review/api.js';
import { fetchSources } from '../api.js';
import { bookWithYear } from '../book-title.js';

/** A held question with the bank and the book it came from. */
export interface HeldItem extends ReviewItem {
  bankId: string;
  book: string;
}

/** Held: waiting for the owner, not deferred (deferred ones wait in the bank's review). */
const isHeld = (item: ReviewItem) => item.status === 'needs_review' && !item.deferred;

async function heldOfBank(bankId: string): Promise<HeldItem[]> {
  const [queue, { sources }] = await Promise.all([fetchQueue(bankId), fetchSources(bankId)]);
  const books = new Map(sources.map((s) => [s.id, bookWithYear(s)]));
  return queue.items
    .filter(isHeld)
    .map((item) => ({ ...item, bankId, book: books.get(item.sourceId) ?? '' }));
}

async function loadHeld() {
  const { banks } = await fetchBanks();
  return (await Promise.all(banks.map((b) => heldOfBank(b.id)))).flat();
}

/** Every held question of the account's banks, from each bank's review queue (M7.1). */
export function useHeld() {
  const { state, reload } = useQuery(loadHeld);
  return {
    held: state.status === 'ready' ? state.data : null,
    error: state.status === 'error' ? state.error : null,
    reload,
  };
}
