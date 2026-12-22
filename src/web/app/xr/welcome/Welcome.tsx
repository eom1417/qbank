import { useState } from 'react';
import { useNavigate } from 'react-router';
import { createBank } from '../../../capabilities/library/api.js';
import { importSample } from '../../../capabilities/sources/api.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { FileUp, Play } from '../../../design-system/components/xr/core/icons.js';
import { TextField } from '../../../design-system/components/xr/core/Inputs.js';
import {
  AppearanceFields,
  SizeStepper,
} from '../../../design-system/components/xr/study/StudyDialogs.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { useReadingPrefs } from '../XrRoot.js';

function Failure({ error }: { error: MessageKey | null }) {
  const { t } = useI18n();
  if (!error) return null;
  return (
    <p className="x-field-error" role="alert">
      {t(error)}
    </p>
  );
}

/** Step 1: the first bank, made on the server under the name the owner gives it. */
function FirstBank({ onNext }: { onNext(bankId: string): void }) {
  const { t } = useI18n();
  const [name, setName] = useState(() => t('xr.welcome.bankDefault'));
  const make = useAction(async () => onNext((await createBank({ name: name.trim() })).id));
  return (
    <div className="x-form">
      <TextField
        label={t('xr.welcome.bankName')}
        hint={t('xr.welcome.bankHint')}
        value={name}
        onChange={setName}
      />
      <Failure error={make.error} />
      <Button
        variant="primary"
        disabled={!name.trim() || make.busy}
        onClick={() => void make.run()}
      >
        {t('xr.welcome.continue')}
      </Button>
    </div>
  );
}

/** Step 2: QBank's own sample book into that bank (read by the rules, M28.1), or the owner's. */
function FirstBook({ bankId, onNext }: { bankId: string; onNext(): void }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const sample = useAction(async () => {
    await importSample(bankId);
    onNext();
  });
  return (
    <div className="x-form">
      <p>{t('xr.welcome.book')}</p>
      <Failure error={sample.error} />
      <Button
        variant="primary"
        icon={Play}
        disabled={sample.busy}
        onClick={() => void sample.run()}
      >
        {t('xr.welcome.sample')}
      </Button>
      <Button icon={FileUp} onClick={() => void navigate(`/banks/${bankId}/import`)}>
        {t('xr.welcome.upload')}
      </Button>
    </div>
  );
}

/** Step 3: reading comfort, applied at once and saved to the account (BE-2). */
function Comfort() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { prefs, change } = useReadingPrefs();
  return (
    <div className="x-reading">
      <p>{t('xr.welcome.comfort')}</p>
      <SizeStepper prefs={prefs} onChange={change} />
      <AppearanceFields prefs={prefs} onChange={change} />
      <Button variant="primary" onClick={() => void navigate('/')}>
        {t('xr.welcome.home')}
      </Button>
    </div>
  );
}

/** First-time setup (S-03): first bank, first book, reading comfort. Skippable at every step. */
export function Welcome() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [bankId, setBankId] = useState<string | null>(null);
  const [step, setStep] = useState(1);
  const named = (id: string) => {
    setBankId(id);
    setStep(2);
  };
  const naming = step === 1;
  const booking = step === 2 && bankId !== null;
  const comfort = step === 3;
  return (
    <main className="x-auth">
      <p className="x-hint x-tnum">{fill(t('xr.welcome.step'), { n: step })}</p>
      <h1 className="x-page-title">{t('xr.welcome.title')}</h1>
      {naming && <FirstBank onNext={named} />}
      {booking && <FirstBook bankId={bankId} onNext={() => setStep(3)} />}
      {comfort && <Comfort />}
      {!comfort && (
        <Button variant="quiet" onClick={() => void navigate('/')}>
          {t('xr.welcome.skip')}
        </Button>
      )}
    </main>
  );
}
