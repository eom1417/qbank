import { useState, type FormEvent } from 'react';
import { Alert, Button, MutedText, TextField } from '../../design-system/index.js';
import { useAction } from '../../platform/forms/use-submit.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { OwnBankChecks } from './BankChecks.js';
import { createRound } from './rounds-api.js';

const NUMBERS = { weeklySize: 20, monthlySize: 50, monthlyMinutes: 60 };

/** The owner sets up a round over some of their banks (M45–M46). */
export function RoundForm({ onMade }: { onMade(): void }) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [bankIds, setBankIds] = useState<string[]>([]);
  const [numbers, setNumbers] = useState(NUMBERS);
  const make = useAction(async () => {
    await createRound({ name, bankIds, ...numbers });
    setName('');
    setBankIds([]);
    onMade();
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void make.run();
  };
  const number = (key: keyof typeof NUMBERS, max: number) => (
    <TextField
      label={t(`rounds.${key}`)}
      type="number"
      min={1}
      max={max}
      value={numbers[key]}
      onChange={(event) => setNumbers({ ...numbers, [key]: Number(event.target.value) })}
    />
  );
  return (
    <form className="qb-stack" onSubmit={submit} noValidate>
      <TextField label={t('rounds.name')} value={name} onChange={(e) => setName(e.target.value)} />
      <MutedText>{t('invites.banks')}</MutedText>
      <OwnBankChecks chosen={bankIds} onChange={setBankIds} />
      {number('weeklySize', 100)}
      {number('monthlySize', 200)}
      {number('monthlyMinutes', 360)}
      {make.error && <Alert tone="error">{t(make.error)}</Alert>}
      <Button type="submit" busy={make.busy} disabled={name.trim() === '' || bankIds.length === 0}>
        {t('rounds.create')}
      </Button>
    </form>
  );
}
