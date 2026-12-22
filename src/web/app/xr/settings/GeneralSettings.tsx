import { useState } from 'react';
import type { Locale } from '../../../../contracts/identity.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { Accessibility, Smartphone } from '../../../design-system/components/xr/core/icons.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import {
  AppearanceFields,
  ShortcutsDialog,
  SizeStepper,
} from '../../../design-system/components/xr/study/StudyDialogs.js';
import { useSession } from '../../../capabilities/identity/session.js';
import { LanguageFields } from '../../../capabilities/identity/xr/LanguageFields.js';
import { PairedDevices } from '../../../capabilities/identity/xr/PairedDevices.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { useReadingPrefs } from '../XrRoot.js';

/** Appearance (Clinic, Calm, Warm), light or dark, and reading size: the account's own (BE-2). */
export function AppearanceSettings() {
  const { t } = useI18n();
  const { prefs, change } = useReadingPrefs();
  return (
    <PageSection title={t('xr.settings.appearance')}>
      <div className="x-reading">
        <SizeStepper prefs={prefs} onChange={change} />
        <AppearanceFields prefs={prefs} onChange={change} />
        <p className="x-hint">{t('xr.settings.appearance.hint')}</p>
      </div>
    </PageSection>
  );
}

/** The interface language and typeface, shown at once; the language is saved to the account. */
export function LanguageSettings() {
  const { t } = useI18n();
  const { updateAccount } = useSession();
  const save = (locale: Locale) => void updateAccount({ locale }).catch(() => undefined);
  return (
    <PageSection title={t('xr.settings.language')}>
      <div className="x-reading">
        <LanguageFields onLocale={save} />
        <p className="x-hint">{t('xr.settings.language.hint')}</p>
      </div>
    </PageSection>
  );
}

export function AccessibilitySettings() {
  const { t } = useI18n();
  const [keys, setKeys] = useState(false);
  return (
    <PageSection title={t('xr.settings.accessibility')}>
      <Callout icon={Accessibility}>{t('xr.settings.accessibility.about')}</Callout>
      <div className="x-actions">
        <Button onClick={() => setKeys(true)}>{t('xr.settings.shortcuts')}</Button>
      </div>
      <ShortcutsDialog open={keys} onClose={() => setKeys(false)} />
    </PageSection>
  );
}

/** Installing the app; on a local install, also the link for the learner's other devices. */
export function DeviceSettings() {
  const { t } = useI18n();
  const { mode } = useSession();
  return (
    <>
      <PageSection title={t('xr.settings.devices')}>
        <Callout icon={Smartphone}>{t('xr.settings.devices.install')}</Callout>
        <p className="x-hint">{t('xr.settings.devices.sync')}</p>
      </PageSection>
      {mode === 'local' && <PairedDevices />}
    </>
  );
}
