import { useCallback } from 'react';
import { fetchHistory } from '../../../capabilities/analytics/api.js';
import { fetchBanks } from '../../../capabilities/library/api.js';
import { fetchGoal } from '../../../capabilities/reminders/api.js';
import { fetchActiveSessions, fetchInvites } from '../../../capabilities/study/api.js';
import { fetchRounds } from '../../../capabilities/study/rounds-api.js';
import { fetchRecentImports } from '../../../capabilities/sources/api.js';
import { useQuery } from '../../../platform/api/use-query.js';
import type { MessageKey } from '../../../platform/i18n/catalog-en.js';

const ready = <T>(state: { status: string; data?: T }) =>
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
    imports: ready(useQuery(fetchRecentImports).state),
    history: ready(useQuery(fetchAllHistory).state),
  };
}

export type HomeData = ReturnType<typeof useHomeData>;

const KINDS = ['random', 'new', 'wrong', 'weak', 'due', 'flagged', 'smart_mix'];

/** "Tutor · New": the session's mode and, when it has a name, its kind. */
export const sessionTitle = (t: (key: MessageKey) => string, mode: string, kind: string) => {
  const head = t(mode === 'exam' ? 'xr.home.exam' : 'xr.home.tutor');
  return KINDS.includes(kind) ? `${head} · ${t(`xr.build.kind.${kind}` as MessageKey)}` : head;
};

export const sessionPath = (mode: string, id: string) =>
  mode === 'exam' ? `/exam/sessions/${id}` : `/study/sessions/${id}`;
