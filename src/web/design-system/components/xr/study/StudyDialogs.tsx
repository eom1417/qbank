import { useState } from 'react';
import { Button, IconButton } from '../core/Button.js';
import { Dialog } from '../core/Dialog.js';
import { Minus, Plus } from '../core/icons.js';
import { Segmented } from '../core/Segmented.js';
import { useXrText, type XrKey } from '../i18n/text.js';
import './dialogs.css';

type Appearance = 'clinic' | 'calm' | 'warm';
type Theme = 'light' | 'dark';
export interface ReadingPrefs {
  step: number;
  appearance: Appearance;
  theme: Theme;
}
const STEPS = 7;

interface PrefsProps {
  prefs: ReadingPrefs;
  onChange(prefs: ReadingPrefs): void;
}

export function SizeStepper({ prefs, onChange }: PrefsProps) {
  const t = useXrText();
  const size = (step: number) => onChange({ ...prefs, step: Math.min(STEPS, Math.max(1, step)) });
  const label = t('reading.step', { n: prefs.step, of: STEPS });
  const smaller = () => size(prefs.step - 1);
  const larger = () => size(prefs.step + 1);
  return (
    <div className="x-reading-row">
      <span className="x-field-label">{t('reading.size')}</span>
      <div className="x-stepper">
        <IconButton
          icon={Minus}
          label={t('reading.smaller')}
          disabled={prefs.step === 1}
          onClick={smaller}
        />
        <output className="x-stepper-value x-tnum">{label}</output>
        <IconButton
          icon={Plus}
          label={t('reading.larger')}
          disabled={prefs.step === STEPS}
          onClick={larger}
        />
      </div>
    </div>
  );
}

/** Appearance (Clinic, Calm, Warm) and light/dark: two independent choices. */
export function AppearanceFields({ prefs, onChange }: PrefsProps) {
  const t = useXrText();
  const looks = [
    { value: 'clinic' as const, label: t('appearance.clinic') },
    { value: 'calm' as const, label: t('appearance.calm') },
    { value: 'warm' as const, label: t('appearance.warm') },
  ];
  const themes = [
    { value: 'light' as const, label: t('theme.light') },
    { value: 'dark' as const, label: t('theme.dark') },
  ];
  return (
    <>
      <span className="x-field-label">{t('reading.appearance')}</span>
      <Segmented
        label={t('reading.appearance')}
        stretch={true}
        value={prefs.appearance}
        segments={looks}
        onChange={(appearance) => onChange({ ...prefs, appearance })}
      />
      <span className="x-field-label">{t('reading.theme')}</span>
      <Segmented
        label={t('reading.theme')}
        stretch={true}
        value={prefs.theme}
        segments={themes}
        onChange={(theme) => onChange({ ...prefs, theme })}
      />
    </>
  );
}

/** Text size, appearance and light/dark, applied live (saved per account in production). */
export function ReadingDialog(props: PrefsProps & { open: boolean; onClose(): void }) {
  const t = useXrText();
  return (
    <Dialog
      open={props.open}
      onClose={props.onClose}
      title={t('reading.title')}
      closeLabel={t('common.close')}
      variant="sheet"
      size="small"
    >
      <div className="x-reading">
        <SizeStepper prefs={props.prefs} onChange={props.onChange} />
        <p className="x-reading-sample">{t('reading.sample')}</p>
        <AppearanceFields prefs={props.prefs} onChange={props.onChange} />
      </div>
    </Dialog>
  );
}

const REPORT_KINDS = ['ambiguous', 'image_missing', 'wrong_key', 'other'] as const;
type ReportKind = (typeof REPORT_KINDS)[number];
const REPORT_KEY: Record<ReportKind, XrKey> = {
  ambiguous: 'report.ambiguous',
  image_missing: 'report.image',
  wrong_key: 'report.key',
  other: 'report.other',
};

function ReportKinds({ kind, onChange }: { kind: ReportKind; onChange(kind: ReportKind): void }) {
  const t = useXrText();
  return (
    <fieldset className="x-report">
      <legend className="x-field-label">{t('report.kind')}</legend>
      {REPORT_KINDS.map((value) => (
        <label key={value} className="x-radio">
          <input
            type="radio"
            name="x-report"
            value={value}
            checked={kind === value}
            onChange={() => onChange(value)}
          />
          {t(REPORT_KEY[value])}
        </label>
      ))}
    </fieldset>
  );
}

/** Report a problem: the four existing report kinds and an optional detail. */
export function ReportDialog(props: {
  open: boolean;
  onClose(): void;
  onSend(kind: ReportKind, detail: string): void;
}) {
  const t = useXrText();
  const [kind, setKind] = useState<ReportKind>('ambiguous');
  const [detail, setDetail] = useState('');
  const footer = (
    <>
      <Button variant="quiet" onClick={props.onClose}>
        {t('common.cancel')}
      </Button>
      <Button variant="primary" onClick={() => props.onSend(kind, detail)}>
        {t('report.send')}
      </Button>
    </>
  );
  return (
    <Dialog
      open={props.open}
      onClose={props.onClose}
      title={t('report.title')}
      closeLabel={t('common.close')}
      variant="sheet"
      size="small"
      footer={footer}
    >
      <ReportKinds kind={kind} onChange={setKind} />
      <label className="x-field x-report-detail">
        <span className="x-field-label">{t('report.detail')}</span>
        <textarea
          className="x-input"
          maxLength={500}
          value={detail}
          onChange={(event) => setDetail(event.target.value)}
        />
      </label>
      <p className="x-report-note">{t('report.note')}</p>
    </Dialog>
  );
}

const KEYS: readonly (readonly [string, XrKey])[] = [
  ['1–9', 'keys.choose'],
  ['⇧1–9', 'keys.eliminate'],
  ['Enter', 'keys.primary'],
  ['← →', 'keys.move'],
  ['F', 'keys.flag'],
  ['M', 'keys.mark'],
  ['S', 'keys.fav'],
  ['H', 'keys.highlight'],
  ['N', 'keys.notes'],
  ['G', 'keys.navigator'],
  ['⇧F', 'keys.nextFlagged'],
  ['E', 'keys.finish'],
  ['?', 'keys.help'],
  ['Esc', 'keys.close'],
];

/** Every shortcut with the visible control it stands for. */
export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose(): void }) {
  const t = useXrText();
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('keys.title')}
      closeLabel={t('common.close')}
      size="small"
    >
      <dl className="x-keys">
        {KEYS.map(([keys, what]) => (
          <div key={what} className="x-keys-row">
            <dt>
              <kbd className="x-keycap">{keys}</kbd>
            </dt>
            <dd>{t(what)}</dd>
          </div>
        ))}
      </dl>
      <p className="x-report-note">{t('keys.note')}</p>
    </Dialog>
  );
}
