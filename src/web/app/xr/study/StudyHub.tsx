import { useCallback, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Plus } from '../../../design-system/components/xr/core/icons.js';
import { Tabs } from '../../../design-system/components/xr/core/Tabs.js';
import { PageHeader } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { fetchHistory } from '../../../capabilities/analytics/api.js';
import { fetchActiveSessions, fetchInvites } from '../../../capabilities/study/api.js';
import { fetchRounds } from '../../../capabilities/study/rounds-api.js';
import { IncomingInvites } from '../../../capabilities/study/xr/IncomingInvites.js';
import { RoundsList } from '../../../capabilities/study/xr/RoundsList.js';
import { Waiting } from '../../../capabilities/study/xr/ScreenState.js';
import { ready } from '../home/home-data.js';
import { HistoryTable } from './HubHistory.js';
import { ActiveSessions } from './HubSessions.js';

type HubTab = 'active' | 'history' | 'rounds' | 'invitations';

/** Each tab has its own address, so the existing /study/rounds and /study/invites stay put. */
const TAB_PATH: Record<HubTab, string> = {
  active: '/study/history?tab=active',
  history: '/study/history',
  rounds: '/study/rounds',
  invitations: '/study/invites',
};

const fetchAllHistory = () => fetchHistory('', '');

/** Each tab's data from its own endpoint; the counts on the tabs come from the same answers. */
function useHubData() {
  const active = useQuery(fetchActiveSessions);
  const history = useQuery(fetchAllHistory);
  const rounds = useQuery(fetchRounds);
  const { reload: reloadActive } = active;
  const { reload: reloadHistory } = history;
  const changed = useCallback(() => {
    reloadActive();
    reloadHistory();
  }, [reloadActive, reloadHistory]);
  return {
    active: ready(active.state)?.sessions.filter((s) => s.status === 'active') ?? null,
    done: ready(history.state)?.sessions.filter((s) => s.status === 'finished') ?? null,
    rounds: ready(rounds.state)?.rounds ?? null,
    reloadRounds: rounds.reload,
    received: ready(useQuery(fetchInvites).state)?.received ?? null,
    changed,
  };
}

type HubData = ReturnType<typeof useHubData>;

function panelOf(tab: HubTab, d: HubData): ReactNode {
  if (tab === 'active')
    return d.active && <ActiveSessions sessions={d.active} changed={d.changed} />;
  if (tab === 'history') return d.done && <HistoryTable sessions={d.done} />;
  if (tab === 'rounds')
    return d.rounds && <RoundsList rounds={d.rounds} onChanged={d.reloadRounds} />;
  return d.received && <IncomingInvites invites={d.received} />;
}

const TABS: readonly HubTab[] = ['active', 'history', 'rounds', 'invitations'];

/** Study hub (S-11): what's running, what's done, rounds and invitations. */
export function StudyHub({ tab: given = 'history' }: { tab?: HubTab }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const asked = useSearchParams()[0].get('tab');
  const tab = TABS.find((x) => x === asked) ?? given;
  const d = useHubData();
  const tabs = [
    { id: 'active' as const, label: t('xr.hub.tab.active'), count: d.active?.length },
    { id: 'history' as const, label: t('xr.hub.tab.history'), count: d.done?.length },
    { id: 'rounds' as const, label: t('xr.hub.tab.rounds'), count: d.rounds?.length },
    {
      id: 'invitations' as const,
      label: t('xr.hub.tab.invitations'),
      count: d.received?.filter((i) => i.status === 'pending').length,
    },
  ];
  return (
    <>
      <PageHeader
        title={t('xr.hub.title')}
        actions={
          <Button variant="primary" icon={Plus} onClick={() => void navigate('/study')}>
            {t('xr.hub.new')}
          </Button>
        }
      />
      <Tabs
        label={t('xr.hub.title')}
        tabs={tabs}
        current={tab}
        onChange={(next) => void navigate(TAB_PATH[next])}
      >
        {panelOf(tab, d) ?? <Waiting />}
      </Tabs>
    </>
  );
}
