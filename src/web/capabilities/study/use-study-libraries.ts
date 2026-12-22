import { useCallback, useMemo } from 'react';
import { useQuery } from '../../platform/api/use-query.js';
import { fetchBanks } from '../library/api.js';
import { fetchInvites } from './api.js';

/** The learner's own library among `StudyBank.library` values; any other is an invitation. */
const OWN_LIBRARY = '';

/** A bank the learner may study, whose library it is in, and who shares it. */
export interface StudyBank {
  id: string;
  name: string;
  library: string;
  sharedBy: string | null;
}

/** Every bank the learner may study (M43): their own, then those of accepted invitations. */
export function useStudyBanks() {
  const own = useQuery(useCallback(() => fetchBanks(), [])).state;
  const invites = useQuery(useCallback(() => fetchInvites(), [])).state;
  const banks = useMemo((): StudyBank[] => {
    const mine = own.status === 'ready' ? own.data.banks : [];
    const active =
      invites.status === 'ready' ? invites.data.received.filter((i) => i.status === 'active') : [];
    return [
      ...mine.map((b) => ({ id: b.id, name: b.name, library: OWN_LIBRARY, sharedBy: null })),
      ...active.flatMap((i) =>
        i.banks.map((b) => ({ id: b.id, name: b.name, library: i.id, sharedBy: i.ownerName })),
      ),
    ];
  }, [own, invites]);
  return { banks, loading: own.status === 'loading' || invites.status === 'loading' };
}
