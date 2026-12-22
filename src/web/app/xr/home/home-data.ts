import { useCallback } from 'react';
import { fetchHistory } from '../../../capabilities/analytics/api.js';
import { fetchBanks } from '../../../capabilities/library/api.js';
import { fetchGoal } from '../../../capabilities/reminders/api.js';
import { fetchActiveSessions, fetchInvites } from '../../../capabilities/study/api.js';
import { fetchRounds } from '../../../capabilities/study/rounds-api.js';
import { fetchImports, fetchRecentImports } from '../../../capabilities/sources/api.js';
import { useQuery } from '../../../platform/api/use-query.js';

/** A query's data once it is ready, null before (or on failure: that section stays out). */
export const ready = <T>(state: { status: string; data?: T }) =>
  state.status === 'ready' ? (state as { data: T }).data : null;

const fetchAllHistory = () => fetchHistory('', '');

/** Everything Home shows, each from its own endpoint; a section waits for only its own data. */
export function useHomeData() {
  return {
    banks: ready(useQuery(useCallback(() => fetchBanks(), [])).state),
    active: ready(useQuery(fetchActiveSessions).state),
    goal: ready(useQuery(fetchGoal).state),
    invites: ready(useQuery(fetchInvites).state),
    rounds: ready(useQuery(fetchRounds).state),
    imports: ready(useQuery(fetchImports).state),
    recent: ready(useQuery(fetchRecentImports).state),
    history: ready(useQuery(fetchAllHistory).state),
  };
}

export type HomeData = ReturnType<typeof useHomeData>;
