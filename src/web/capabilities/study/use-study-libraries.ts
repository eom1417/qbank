import { useCallback, useState } from 'react';
import { useQuery } from '../../platform/api/use-query.js';
import { fetchBanks } from '../library/api.js';
import { fetchInvites } from './api.js';

/**
 * The libraries a learner can study from (M43): their own ('') and each accepted, active
 * invitation; and the banks of the chosen one.
 */
export function useStudyLibraries() {
  const [library, setLibrary] = useState('');
  const own = useQuery(useCallback(() => fetchBanks(), [])).state;
  const invites = useQuery(useCallback(() => fetchInvites(), [])).state;
  const shared =
    invites.status === 'ready' ? invites.data.received.filter((i) => i.status === 'active') : [];
  const ownBanks = own.status === 'ready' ? own.data.banks : [];
  const banks =
    library === '' ? ownBanks : (shared.find((invite) => invite.id === library)?.banks ?? []);
  const loading = own.status === 'loading';
  return { library, setLibrary, shared, banks, loading };
}
