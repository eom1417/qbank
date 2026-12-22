import { useCallback } from 'react';
import { useQuery } from '../../platform/api/use-query.js';
import { fetchSources } from './api.js';

/** The bank's question files an answer-key file may answer (M6.3, JY-03): not answer keys. */
export function useAnswerableSources(bankId: string) {
  const load = useCallback(() => fetchSources(bankId), [bankId]);
  const { state } = useQuery(load);
  return state.status === 'ready'
    ? state.data.sources.filter((source) => source.sourceType !== 'answer_key')
    : [];
}
