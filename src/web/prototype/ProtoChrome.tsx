import { useState } from 'react';
import { Button } from '../design-system/components/xr/core/Button.js';
import { Switch } from '../design-system/components/xr/core/Choice.js';
import { Dialog } from '../design-system/components/xr/core/Dialog.js';
import { Segmented } from '../design-system/components/xr/core/Segmented.js';
import { CloudOff, RotateCcw, Settings } from '../design-system/components/xr/core/icons.js';
import {
  AppearanceFields,
  SizeStepper,
} from '../design-system/components/xr/study/StudyDialogs.js';
import { useL } from './l10n.js';
import { STATE_KINDS } from './screens/StateScreen.js';
import { useProtoText, useSettings } from './settings.js';
import { change, db, useDb } from './sim/db.js';

function NetworkFields() {
  const t = useProtoText();
  const { settings, update } = useSettings();
  const speed = settings.latency > 1000 ? 'slow' : 'fast';
  const setSpeed = (value: string) => update({ latency: value === 'slow' ? 1500 : 350 });
  const failing = settings.failNext;
  const failLabel = t(failing ? 'failArmed' : 'failNext');
  return (
    <>
      <span className="x-field-label">{t('network')}</span>
      <Segmented
        label={t('network')}
        stretch={true}
        value={speed}
        segments={[
          { value: 'fast', label: t('fast') },
          { value: 'slow', label: t('slow') },
        ]}
        onChange={setSpeed}
      />
      <Button
        variant={failing ? 'danger' : 'secondary'}
        icon={CloudOff}
        onClick={() => update({ failNext: !failing })}
      >
        {failLabel}
      </Button>
    </>
  );
}

export function LanguageFields() {
  const t = useProtoText();
  const { settings, update } = useSettings();
  return (
    <>
      <span className="x-field-label">{t('language')}</span>
      <Segmented
        label={t('language')}
        stretch={true}
        value={settings.lang}
        segments={[
          { value: 'en', label: 'English' },
          { value: 'ar', label: 'العربية' },
        ]}
        onChange={(lang) => update({ lang })}
      />
      <span className="x-field-label">{t('arabicFont')}</span>
      <Segmented
        label={t('arabicFont')}
        stretch={true}
        value={settings.arabicFont}
        segments={[
          { value: 'plex', label: 'IBM Plex Sans Arabic' },
          { value: 'noto', label: 'Noto Sans Arabic' },
        ]}
        onChange={(arabicFont) => update({ arabicFont })}
      />
    </>
  );
}

const DEMOS: [string, string, string][] = [
  ['#/landing', 'Landing page', 'صفحة الهبوط'],
  ['#/sign-in', 'Sign in', 'تسجيل الدخول'],
  ['#/welcome', 'First-time setup', 'الإعداد الأول'],
  ['#/invite?code=in-2', 'Invitation to accept', 'دعوة للقبول'],
  ['#/invite?code=in-3', 'Expired invitation', 'دعوة منتهية'],
  ['#/t?token=lnk-1', 'Share link: exam', 'رابط مشاركة: اختبار'],
  ['#/t?token=lnk-2', 'Share link: paused', 'رابط مشاركة: متوقف'],
  ...STATE_KINDS.map((k): [string, string, string] => [
    `#/state?kind=${k}`,
    `State: ${k}`,
    `حالة: ${k}`,
  ]),
];

/** Who is signed in, a clean slate, and direct links to entry pages and states. */
function DemoFields({ onGo }: { onGo(): void }) {
  const l = useL();
  const d = useDb();
  const role = d.role;
  return (
    <>
      <span className="x-field-label">{l('Signed in as', 'مسجّل باسم')}</span>
      <Segmented
        label={l('Signed in as', 'مسجّل باسم')}
        stretch={true}
        value={role}
        segments={[
          { value: 'owner', label: l('Library owner', 'مالك المكتبة') },
          { value: 'invitee', label: l('Invited learner', 'متعلم مدعو') },
        ]}
        onChange={(next) => change((d) => ({ ...d, role: next }))}
      />
      <Switch
        label={l('Also the service operator', 'وهو مشغّل الخدمة أيضًا')}
        checked={d.operator}
        onChange={(operator) => change((x) => ({ ...x, operator }))}
      />
      <Button icon={RotateCcw} onClick={() => db.reset()}>
        {l('Reset simulated data', 'أعد ضبط البيانات المحاكاة')}
      </Button>
      <span className="x-field-label">{l('Entry pages and states', 'صفحات الدخول والحالات')}</span>
      {DEMOS.map(([href, en, ar]) => (
        <a key={href} className="proto-link" href={href} onClick={onGo}>
          {l(en, ar)}
        </a>
      ))}
    </>
  );
}

/** The always-visible "prototype · simulated data" strip and its control drawer. */
export function ProtoChrome() {
  const t = useProtoText();
  const { settings, update } = useSettings();
  const [open, setOpen] = useState(false);
  const prefs = settings.prefs;
  return (
    <div className="proto-strip" role="note">
      <span className="proto-strip-label">{t('strip')}</span>
      <Button size="compact" variant="quiet" icon={Settings} onClick={() => setOpen(true)}>
        {t('controls')}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t('controls')}
        closeLabel="×"
        variant="drawer"
      >
        <div className="x-reading">
          <SizeStepper prefs={prefs} onChange={(next) => update({ prefs: next })} />
          <AppearanceFields prefs={prefs} onChange={(next) => update({ prefs: next })} />
          <LanguageFields />
          <NetworkFields />
          <DemoFields onGo={() => setOpen(false)} />
          <span className="x-field-label">{t('labs')}</span>
          <a className="proto-link" href="#/lab/navigator" onClick={() => setOpen(false)}>
            {t('labNavigator')}
          </a>
          <a className="proto-link" href="#/lab/type" onClick={() => setOpen(false)}>
            {t('labType')}
          </a>
        </div>
      </Dialog>
    </div>
  );
}
