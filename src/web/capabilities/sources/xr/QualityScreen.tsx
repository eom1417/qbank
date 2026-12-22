import type { ReactNode } from 'react';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { TriangleExclamationPoint } from '../../../design-system/components/xr/core/icons.js';
import { Tabs } from '../../../design-system/components/xr/core/Tabs.js';
import { PageHeader } from '../../../design-system/components/xr/shell/AppShell.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { useTabParam } from '../../../platform/routing/use-tab-param.js';
import { Duplicates } from './Duplicates.js';
import { HeldList } from './HeldList.js';
import { useHeld } from './use-held.js';

type Tab = 'held' | 'duplicates';
const TABS: readonly Tab[] = ['held', 'duplicates'];

/** Quality center (S-17): held questions by reason, and duplicate pairs. */
export function QualityScreen() {
  const { t } = useI18n();
  const [tab, setTab] = useTabParam(TABS);
  const held = useHeld();
  const tabs = [
    { id: 'held' as const, label: t('xr.imp.held'), count: held.held?.length },
    { id: 'duplicates' as const, label: t('xr.imp.dups') },
  ];
  const panels: Record<Tab, ReactNode> = {
    held: <HeldList held={held} />,
    duplicates: <Duplicates />,
  };
  return (
    <>
      <PageHeader title={t('xr.imp.quality')} />
      <Callout icon={TriangleExclamationPoint} tone="warning">
        {t('xr.imp.quality.faithful')}
      </Callout>
      <Tabs label={t('xr.imp.quality.tabs')} tabs={tabs} current={tab} onChange={setTab}>
        {panels[tab]}
      </Tabs>
    </>
  );
}
