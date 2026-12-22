import { useState } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import {
  Accessibility,
  LogOut,
  Smartphone,
} from '../../../design-system/components/xr/core/icons.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import {
  AppearanceFields,
  ShortcutsDialog,
  SizeStepper,
} from '../../../design-system/components/xr/study/StudyDialogs.js';
import { useL } from '../../l10n.js';
import { LanguageFields } from '../../ProtoChrome.js';
import { go } from '../../router.js';
import { useSettings } from '../../settings.js';

export function AccountSettings() {
  const l = useL();
  return (
    <PageSection title={l('Account', 'الحساب')}>
      <dl className="proto-form">
        <dt className="x-field-label">{l('Name', 'الاسم')}</dt>
        <dd>{l('Simulated learner', 'متعلم محاكى')}</dd>
        <dt className="x-field-label">{l('Email', 'البريد')}</dt>
        <dd>
          <bdi>learner@example.test</bdi>
        </dd>
      </dl>
      <Button icon={LogOut} onClick={() => go('#/landing')}>
        {l('Sign out', 'تسجيل الخروج')}
      </Button>
    </PageSection>
  );
}

export function AppearanceSettings() {
  const l = useL();
  const { settings, update } = useSettings();
  return (
    <PageSection title={l('Appearance and reading', 'المظهر والقراءة')}>
      <div className="x-reading">
        <SizeStepper prefs={settings.prefs} onChange={(prefs) => update({ prefs })} />
        <AppearanceFields prefs={settings.prefs} onChange={(prefs) => update({ prefs })} />
        <p className="proto-hint">
          {l(
            'The same settings are in the study workspace under Reading.',
            'الإعدادات نفسها في مساحة الدراسة تحت القراءة.',
          )}
        </p>
      </div>
    </PageSection>
  );
}

export function LanguageSettings() {
  const l = useL();
  return (
    <PageSection title={l('Language', 'اللغة')}>
      <div className="x-reading">
        <LanguageFields />
        <p className="proto-hint">
          {l('Questions keep the language they were written in.', 'تبقى الأسئلة بلغتها الأصلية.')}
        </p>
      </div>
    </PageSection>
  );
}

export function AccessibilitySettings() {
  const l = useL();
  const [keys, setKeys] = useState(false);
  return (
    <PageSection title={l('Accessibility', 'سهولة الوصول')}>
      <Callout icon={Accessibility}>
        {l(
          'Motion follows your device’s “Reduce motion” setting. Every action works with a keyboard and a screen reader, and colour is never the only signal.',
          'تتبع الحركة إعداد «تقليل الحركة» في جهازك. كل إجراء يعمل بلوحة المفاتيح وقارئ الشاشة، واللون ليس الإشارة الوحيدة أبدًا.',
        )}
      </Callout>
      <div className="proto-actions">
        <Button onClick={() => setKeys(true)}>
          {l('Keyboard shortcuts', 'اختصارات لوحة المفاتيح')}
        </Button>
      </div>
      <ShortcutsDialog open={keys} onClose={() => setKeys(false)} />
    </PageSection>
  );
}

export function DeviceSettings() {
  const l = useL();
  return (
    <PageSection title={l('Devices and app', 'الأجهزة والتطبيق')}>
      <Callout icon={Smartphone}>
        {l(
          'Install QBank like an app: on iPhone or iPad, open it in Safari, tap Share, then “Add to Home Screen”. On a computer, use the install button in the address bar.',
          'ثبّت QBank كتطبيق: على iPhone أو iPad افتحه في Safari، ثم اضغط مشاركة ثم «إضافة إلى الشاشة الرئيسية». على الحاسوب استخدم زر التثبيت في شريط العنوان.',
        )}
      </Callout>
      <p className="proto-hint">
        {l(
          'Your progress is saved on the server, so any signed-in device continues where you left off.',
          'يُحفظ تقدمك على الخادم، فيكمل أي جهاز مسجل الدخول من حيث توقفت.',
        )}
      </p>
    </PageSection>
  );
}
