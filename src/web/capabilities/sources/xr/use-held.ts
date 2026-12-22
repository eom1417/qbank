import type { ReviewItem } from '../../../../contracts/review.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { fetchBanks } from '../../library/api.js';
import { approveSafe, fetchQueue } from '../../review/api.js';
import { fetchSources } from '../api.js';
import { bookWithYear } from '../book-title.js';

/** A held question with the bank and the book it came from. */
export interface HeldItem extends ReviewItem {
  bankId: string;
  book: string;
}

/** Waiting for the owner, deferred ones included: they stay out of study until settled. */
const isHeld = (item: ReviewItem) => item.status === 'needs_review';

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

/** Approves the safe ones among the questions, bank by bank (FR-09-006). */
export async function approveSafeOf(items: readonly HeldItem[]) {
  let approved = 0;
  for (const bankId of new Set(items.map((h) => h.bankId))) {
    const ids = items.filter((h) => h.bankId === bankId).map((h) => h.id);
    approved += (await approveSafe(bankId, ids)).approved;
  }
  return { approved, kept: items.length - approved };
}

/** Every held question of the account's banks, from each bank's review queue (M7.1). */
export function useHeld() {
  const { state, reload } = useQuery(loadHeld);
  const all = state.status === 'ready' ? state.data : null;
  return {
    held: all && all.filter((h) => !h.deferred),
    deferred: all ? all.filter((h) => h.deferred) : [],
    error: state.status === 'error' ? state.error : null,
    reload,
  };
}
