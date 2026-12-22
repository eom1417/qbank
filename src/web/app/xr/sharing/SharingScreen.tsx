import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { Tabs } from '../../../design-system/components/xr/core/Tabs.js';
import { PageHeader, Row, Rows } from '../../../design-system/components/xr/shell/AppShell.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { Links } from '../../../capabilities/channels/xr/Links.js';
import { Invitations } from '../../../capabilities/study/xr/Invitations.js';

type Tab = 'invitations' | 'links' | 'rounds';
const TABS: readonly Tab[] = ['invitations', 'links', 'rounds'];

/** Until the rounds list is composed in, the tab leads to the rounds screen. */
function RoundsLink() {
  const { t } = useI18n();
  return (
    <Rows label={t('xr.share.tab.rounds')}>
      <Row title={t('xr.share.rounds.open')} href="/study/rounds" />
    </Rows>
  );
}

/**
 * Sharing (S-20): invitations to banks (study), governed links (channels) and rounds. Owner
 * only; the server checks every request. `rounds` is the rounds list, owned by study.
 */
export function SharingScreen({ rounds }: { rounds?: ReactNode }) {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const asked = params.get('tab') as Tab | null;
  const tab: Tab = asked && TABS.includes(asked) ? asked : 'invitations';
  const tabs = TABS.map((id) => ({ id, label: t(`xr.share.tab.${id}`) }));
  const panels: Record<Tab, ReactNode> = {
    invitations: <Invitations />,
    links: <Links />,
    rounds: rounds ?? <RoundsLink />,
  };
  return (
    <>
      <PageHeader title={t('xr.share.title')} description={t('xr.share.description')} />
      <Tabs
        label={t('xr.share.title')}
        tabs={tabs}
        current={tab}
        onChange={(next) => setParams({ tab: next })}
      >
        {panels[tab]}
      </Tabs>
    </>
  );
}
