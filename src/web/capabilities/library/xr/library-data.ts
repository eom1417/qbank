import { useCallback } from 'react';
import type { BankResponse } from '../../../../contracts/library.js';
import type { SourceListResponse } from '../../../../contracts/sources.js';
import { fetchHistory } from '../../analytics/api.js';
import { fetchSources } from '../../sources/api.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { browseQuestions } from '../browse-api.js';
import { collectionFilter, requestOf, type Collection } from './browse-model.js';
import { fetchBanks } from '../api.js';
import { lastStudiedOf } from '../library-view.js';

type Source = SourceListResponse['sources'][number];

/** A bank's books and questions as its sources say: ready to study, and held for review. */
export interface BankCounts {
  books: number;
  ready: number;
  held: number;
}

export const NO_COUNTS: BankCounts = { books: 0, ready: 0, held: 0 };

/** The question books (answer keys aside) and their real question counts. */
export const countsOf = (sources: readonly Source[]): BankCounts => {
  const books = sources.filter((s) => s.sourceType !== 'answer_key');
  return {
    books: books.length,
    ready: sources.reduce((n, s) => n + s.questions.eligible, 0),
    held: sources.reduce((n, s) => n + s.questions.needsReview, 0),
  };
};

const ready = <T>(state: { status: string; data?: T }) =>
  state.status === 'ready' ? (state as { data: T }).data : null;

/** Each bank's counts, read from its sources. */
function useCounts(banks: readonly BankResponse[] | null) {
  const load = useCallback(async () => {
    const all = await Promise.all(
      (banks ?? []).map(async (b) => [b.id, countsOf((await fetchSources(b.id)).sources)] as const),
    );
    return new Map(all);
  }, [banks]);
  return ready(useQuery(load).state) ?? new Map<string, BankCounts>();
}

const fetchAllHistory = () => fetchHistory('', '');

/** The banks, their counts and when each was last studied (S-05). */
export function useLibraryData(archived: boolean) {
  const load = useCallback(() => fetchBanks(archived ? 'include' : 'exclude'), [archived]);
  const { state, reload } = useQuery(load);
  const banks = ready(state)?.banks ?? null;
  const history = ready(useQuery(fetchAllHistory).state);
  return {
    state,
    reload,
    banks,
    counts: useCounts(banks),
    studied: lastStudiedOf(history?.sessions ?? []),
  };
}

/** How many questions a collection holds across these banks: the server's own count. */
export async function collectionCount(bankIds: readonly string[], collection: Collection) {
  if (bankIds.length === 0) return 0;
  const untagged = collection === 'unclassified' ? { untaggedOnly: true } : {};
  const scope = { bankIds: [...bankIds], ...untagged };
  const request = requestOf(collectionFilter(collection), scope, 0);
  return (await browseQuestions({ ...request, limit: 1 })).total;
}
