import type { ReactNode } from 'react';
import { Tabs } from '../../../design-system/components/xr/core/Tabs.js';
import { PageHeader } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { useTabParam } from '../../../platform/routing/use-tab-param.js';
import { Links } from '../../../capabilities/channels/xr/Links.js';
import { fetchRounds } from '../../../capabilities/study/rounds-api.js';
import { Invitations } from '../../../capabilities/study/xr/Invitations.js';
import { RoundsList } from '../../../capabilities/study/xr/RoundsList.js';
import { Missing, Waiting } from '../../../capabilities/study/xr/ScreenState.js';

type Tab = 'invitations' | 'links' | 'rounds';
const TABS: readonly Tab[] = ['invitations', 'links', 'rounds'];

/** The account's rounds, as in Study. */
function Rounds() {
  const { state, reload } = useQuery(fetchRounds);
  if (state.status === 'loading') return <Waiting />;
  if (state.status === 'error') return <Missing error={state.error} />;
  return <RoundsList rounds={state.data.rounds} onChanged={reload} />;
}

/**
 * Sharing (S-20): invitations to banks (study), governed links (channels) and rounds. Owner
 * only; the server checks every request.
 */
export function SharingScreen() {
  const { t } = useI18n();
  const [tab, setTab] = useTabParam(TABS);
  const tabs = TABS.map((id) => ({ id, label: t(`xr.share.tab.${id}`) }));
  const panels: Record<Tab, ReactNode> = {
    invitations: <Invitations />,
    links: <Links />,
    rounds: <Rounds />,
  };
  return (
    <>
      <PageHeader title={t('xr.share.title')} description={t('xr.share.description')} />
      <Tabs label={t('xr.share.title')} tabs={tabs} current={tab} onChange={setTab}>
        {panels[tab]}
      </Tabs>
    </>
  );
}
