import { useState } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { FileUp, Play } from '../../../design-system/components/xr/core/icons.js';
import { TextField } from '../../../design-system/components/xr/core/Inputs.js';
import {
  AppearanceFields,
  SizeStepper,
} from '../../../design-system/components/xr/study/StudyDialogs.js';
import { useL } from '../../l10n.js';
import { go } from '../../router.js';
import { useSettings } from '../../settings.js';
import { startImport } from '../../sim/import-actions.js';
import { createBank } from '../../sim/library-actions.js';

function FirstBank({ onNext }: { onNext(bankId: string): void }) {
  const l = useL();
  const [name, setName] = useState(l('My first bank', 'بنكي الأول'));
  return (
    <div className="proto-form">
      <TextField
        label={l('Name your first question bank', 'سمِّ أول بنك أسئلة')}
        hint={l(
          'A bank holds one or more books. You can rename it later.',
          'يضم البنك كتابًا أو أكثر. يمكنك تغيير الاسم لاحقًا.',
        )}
        value={name}
        onChange={setName}
      />
      <Button
        variant="primary"
        disabled={!name.trim()}
        onClick={() => onNext(createBank(name.trim()))}
      >
        {l('Continue', 'تابع')}
      </Button>
    </div>
  );
}

function FirstBook({ bankId, onNext }: { bankId: string; onNext(): void }) {
  const l = useL();
  const sample = () => {
    startImport({
      file: 'Sample question book 2024.pdf',
      bankId,
      bookTitle: 'Sample question book 2024',
      editionYear: 2024,
      pages: 60,
      capabilities: [],
    });
    onNext();
  };
  return (
    <div className="proto-form">
      <p>
        {l(
          'Bring in a book, or see how it works with a sample.',
          'أدخل كتابًا، أو جرّب بكتاب نموذجي.',
        )}
      </p>
      <Button variant="primary" icon={Play} onClick={sample}>
        {l('Try the sample', 'جرّب النموذج')}
      </Button>
      <Button icon={FileUp} onClick={() => go('#/imports')}>
        {l('Upload a book', 'ارفع كتابًا')}
      </Button>
    </div>
  );
}

function Comfort() {
  const l = useL();
  const { settings, update } = useSettings();
  return (
    <div className="x-reading">
      <p>
        {l(
          'Make reading comfortable. You can change this any time.',
          'اجعل القراءة مريحة. يمكنك التغيير في أي وقت.',
        )}
      </p>
      <SizeStepper prefs={settings.prefs} onChange={(prefs) => update({ prefs })} />
      <AppearanceFields prefs={settings.prefs} onChange={(prefs) => update({ prefs })} />
      <Button variant="primary" onClick={() => go('#/')}>
        {l('Go to Home', 'إلى الرئيسية')}
      </Button>
    </div>
  );
}

/** Onboarding (S-03): first bank → first book → reading comfort. Skippable at every step. */
export function Welcome() {
  const l = useL();
  const [bankId, setBankId] = useState<string | null>(null);
  const [step, setStep] = useState(1);
  const named = (id: string) => {
    setBankId(id);
    setStep(2);
  };
  return (
    <main className="proto-auth">
      <p className="proto-hint x-tnum">{l(`Step ${step} of 3`, `الخطوة ${step} من 3`)}</p>
      <h1 className="x-page-title">{l('Welcome to QBank', 'مرحبًا بك في QBank')}</h1>
      {step === 1 && <FirstBank onNext={named} />}
      {step === 2 && bankId && <FirstBook bankId={bankId} onNext={() => setStep(3)} />}
      {step === 3 && <Comfort />}
      {step < 3 && (
        <Button variant="quiet" onClick={() => go('#/')}>
          {l('Skip for now', 'تخطَّ الآن')}
        </Button>
      )}
    </main>
  );
}
