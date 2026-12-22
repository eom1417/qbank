import { useCallback } from 'react';
import { useQuery } from '../../../platform/api/use-query.js';
import { fetchFacets, fetchInvites } from '../../study/api.js';
import type { BankCounts } from './library-data.js';

/** A bank shared with the learner by an accepted, active invitation (M43). */
export interface SharedBank {
  id: string;
  name: string;
  ownerName: string;
}

/** The banks the account's accepted, active invitations open to it, each once. */
export function useSharedBanks() {
  const { state } = useQuery(fetchInvites);
  if (state.status !== 'ready') return { banks: [], loading: state.status === 'loading' };
  const all: SharedBank[] = state.data.received
    .filter((invite) => invite.status === 'active')
    .flatMap((invite) => invite.banks.map((b) => ({ ...b, ownerName: invite.ownerName })));
  const banks = all.filter((bank, i) => all.findIndex((b) => b.id === bank.id) === i);
  return { banks, loading: false };
}

/** What the server counts in a shared bank, within what the invitation opens. */
async function sharedCounts(id: string): Promise<BankCounts> {
  const facets = await fetchFacets({ bankIds: [id] });
  const ready = facets.editionYears.reduce((n, y) => n + y.questions, 0);
  return { books: facets.books.length, ready, held: 0 };
}

/** Books and ready questions the learner may study in each shared bank: the server's counts. */
export function useSharedCounts(banks: readonly SharedBank[]) {
  const key = banks.map((b) => b.id).join(',');
  const load = useCallback(async () => {
    const ids = key ? key.split(',') : [];
    return new Map(await Promise.all(ids.map(async (id) => [id, await sharedCounts(id)] as const)));
  }, [key]);
  const { state } = useQuery(load);
  return state.status === 'ready' ? state.data : new Map<string, BankCounts>();
}
