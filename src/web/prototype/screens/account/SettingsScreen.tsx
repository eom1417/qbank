import type { ReactNode } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { ArrowLeft } from '../../../design-system/components/xr/core/icons.js';
import { useLayout } from '../../../design-system/components/xr/core/use-layout.js';
import { Tree } from '../../../design-system/components/xr/core/Tree.js';
import { PageHeader } from '../../../design-system/components/xr/shell/AppShell.js';
import { useL, type L } from '../../l10n.js';
import { go } from '../../router.js';
import { AiSettings } from './AiSettings.js';
import { DataSettings } from './DataSettings.js';
import {
  AccessibilitySettings,
  AccountSettings,
  AppearanceSettings,
  DeviceSettings,
  LanguageSettings,
} from './GeneralSettings.js';
import { GoalSettings } from './GoalSettings.js';

type Section =
  'account' | 'appearance' | 'language' | 'goals' | 'ai' | 'accessibility' | 'devices' | 'data';

const SECTIONS: Record<Section, { name: [string, string]; render(): ReactNode }> = {
  account: { name: ['Account', 'الحساب'], render: () => <AccountSettings /> },
  appearance: {
    name: ['Appearance and reading', 'المظهر والقراءة'],
    render: () => <AppearanceSettings />,
  },
  language: { name: ['Language', 'اللغة'], render: () => <LanguageSettings /> },
  goals: { name: ['Goals and reminders', 'الأهداف والتذكيرات'], render: () => <GoalSettings /> },
  ai: { name: ['AI', 'الذكاء الاصطناعي'], render: () => <AiSettings /> },
  accessibility: {
    name: ['Accessibility', 'سهولة الوصول'],
    render: () => <AccessibilitySettings />,
  },
  devices: { name: ['Devices and app', 'الأجهزة والتطبيق'], render: () => <DeviceSettings /> },
  data: { name: ['Data and privacy', 'البيانات والخصوصية'], render: () => <DataSettings /> },
};

const items = (l: L) =>
  (Object.keys(SECTIONS) as Section[]).map((id) => ({
    key: id,
    id,
    label: l(...SECTIONS[id].name),
    depth: 0,
  }));

function BackToList() {
  const l = useL();
  return (
    <Button size="compact" icon={ArrowLeft} onClick={() => go('#/settings')}>
      {l('All settings', 'كل الإعدادات')}
    </Button>
  );
}

/** Settings (S-22): one section at a time, chosen from the list; every change saves at once. */
export function SettingsScreen({ params }: { params: URLSearchParams }) {
  const l = useL();
  const asked = params.get('section') as Section | null;
  const section: Section = asked && asked in SECTIONS ? asked : 'account';
  const phone = useLayout() === 'phone';
  const detailOnly = phone && asked !== null;
  return (
    <>
      <PageHeader
        title={l('Settings', 'الإعدادات')}
        description={l('Changes save as you make them.', 'تُحفظ التغييرات فور إجرائها.')}
        actions={detailOnly && <BackToList />}
      />
      <div className="proto-split proto-split--index">
        {!detailOnly && (
          <Tree
            label={l('Settings sections', 'أقسام الإعدادات')}
            items={items(l)}
            current={phone ? null : section}
            onSelect={(id) => go(`#/settings?section=${id}`)}
          />
        )}
        {(!phone || detailOnly) && <div>{SECTIONS[section].render()}</div>}
      </div>
    </>
  );
}
