import { useState, type FormEvent } from 'react';
import { Alert, Button, TextField } from '../../design-system/index.js';
import { useAction } from '../../platform/forms/use-submit.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { saveEditionYear } from './api.js';

/** The book's year (M42): proposed from the file name, corrected here; empty means unknown. */
export function EditionYearField({
  sourceId,
  year,
  onChange,
}: {
  sourceId: string;
  year: number | null;
  onChange(): void;
}) {
  const { t } = useI18n();
  const [value, setValue] = useState(year === null ? '' : String(year));
  const save = useAction(async () => {
    await saveEditionYear(sourceId, value.trim() === '' ? null : Number(value));
    onChange();
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void save.run();
  };
  return (
    <form className="qb-row" onSubmit={submit} noValidate>
      <TextField
        label={t('study.scope.year')}
        type="number"
        min={1950}
        max={2100}
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <Button type="submit" variant="secondary" busy={save.busy}>
        {t('study.scope.yearSave')}
      </Button>
      {save.error && <Alert tone="error">{t(save.error)}</Alert>}
    </form>
  );
}
