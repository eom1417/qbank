import type { ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { ArrowLeft } from '../../../design-system/components/xr/core/icons.js';
import { Tree } from '../../../design-system/components/xr/core/Tree.js';
import { useLayout } from '../../../design-system/components/xr/core/use-layout.js';
import { PageHeader } from '../../../design-system/components/xr/shell/AppShell.js';
import { HealthSection } from '../../../capabilities/health/xr/HealthSection.js';
import { AccountSection } from '../../../capabilities/identity/xr/AccountSection.js';
import { StudyDefaults } from '../../../capabilities/identity/xr/StudyDefaults.js';
import { GoalSettings } from '../../../capabilities/reminders/xr/GoalSettings.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { AiSettings } from './AiSettings.js';
import { DataSettings } from './DataSettings.js';
import {
  AccessibilitySettings,
  AppearanceSettings,
  DeviceSettings,
  LanguageSettings,
} from './GeneralSettings.js';

type Section =
  | 'account'
  | 'appearance'
  | 'language'
  | 'goals'
  | 'ai'
  | 'accessibility'
  | 'devices'
  | 'data'
  | 'study'
  | 'health';

const SECTIONS: Record<Section, { name: MessageKey; render(): ReactNode }> = {
  account: { name: 'xr.settings.account', render: () => <AccountSection /> },
  appearance: { name: 'xr.settings.appearance', render: () => <AppearanceSettings /> },
  language: { name: 'xr.settings.language', render: () => <LanguageSettings /> },
  goals: { name: 'xr.settings.goals', render: () => <GoalSettings /> },
  ai: { name: 'xr.ai.title', render: () => <AiSettings /> },
  accessibility: { name: 'xr.settings.accessibility', render: () => <AccessibilitySettings /> },
  devices: { name: 'xr.settings.devices', render: () => <DeviceSettings /> },
  data: { name: 'xr.data.title', render: () => <DataSettings /> },
  study: { name: 'settings.study.title', render: () => <StudyDefaults /> },
  health: { name: 'health.title', render: () => <HealthSection /> },
};

const isSection = (id: string | null): id is Section => id !== null && id in SECTIONS;

function BackToList() {
  const { t } = useI18n();
  const navigate = useNavigate();
  return (
    <Button size="compact" icon={ArrowLeft} onClick={() => void navigate('/settings')}>
      {t('xr.settings.all')}
    </Button>
  );
}

/**
 * Settings (S-22): one section at a time, chosen from the list (`?section=`); every change saves
 * at once, to the account or the capability that owns it.
 */
export function XrSettings() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const asked = params.get('section');
  const section: Section = isSection(asked) ? asked : 'account';
  const phone = useLayout() === 'phone';
  const detailOnly = phone && asked !== null;
  const items = (Object.keys(SECTIONS) as Section[]).map((id) => ({
    ...{ key: id, id, depth: 0 },
    label: t(SECTIONS[id].name),
  }));
  const list = !detailOnly && (
    <Tree
      label={t('xr.settings.sections')}
      items={items}
      current={phone ? null : section}
      onSelect={(id) => void navigate(`/settings?section=${id}`)}
    />
  );
  const detail = (!phone || detailOnly) && <div>{SECTIONS[section].render()}</div>;
  return (
    <>
      <PageHeader
        title={t('xr.settings.title')}
        description={t('xr.settings.about')}
        actions={detailOnly && <BackToList />}
      />
      <div className="x-split x-split--index">
        {list}
        {detail}
      </div>
    </>
  );
}
