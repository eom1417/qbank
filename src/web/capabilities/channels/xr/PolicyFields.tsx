import type { ReactNode } from 'react';
import { SelectField, TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { fromLocalInput, numberChoices, numberOrNull, toLocalInput } from '../policy-form.js';
import { RETENTION_DAYS } from '../rule-options.js';

interface AdvancedProps {
  children: ReactNode;
  /** Controlled when given (a rule with an error opens it); folded by default. */
  open?: boolean;
  onToggle?(open: boolean): void;
}

/** The rules beyond the main choices, folded away until the owner opens them. */
export function Advanced({ children, open, onToggle }: AdvancedProps) {
  const { t } = useI18n();
  return (
    <details open={open} onToggle={(e) => onToggle?.(e.currentTarget.open)}>
      <summary className="x-field-label">{t('sharing.form.advanced.show')}</summary>
      <div className="x-form">{children}</div>
    </details>
  );
}

/** Who is sharing, as receivers see it (optional). */
export function PresenterField(props: { value: string; onChange(value: string): void }) {
  const { t } = useI18n();
  return <TextField label={t('sharing.form.presenter')} {...props} />;
}

interface ScheduleProps {
  startsAt: string | null;
  endsAt: string | null;
  onChange(patch: { startsAt?: string | null; endsAt?: string | null }): void;
  /** What an empty close means for this share. */
  endsLabel?: MessageKey;
  error?: string | undefined;
}

/** When the share opens and closes, in the owner's own time. */
export function ScheduleFields({ startsAt, endsAt, onChange, endsLabel, error }: ScheduleProps) {
  const { t } = useI18n();
  return (
    <>
      <TextField
        label={t('sharing.form.startsAt')}
        type="datetime-local"
        value={toLocalInput(startsAt)}
        onChange={(v) => onChange({ startsAt: fromLocalInput(v) })}
      />
      <TextField
        label={t(endsLabel ?? 'sharing.form.endsAt')}
        type="datetime-local"
        value={toLocalInput(endsAt)}
        error={error}
        onChange={(v) => onChange({ endsAt: fromLocalInput(v) })}
      />
    </>
  );
}

/** How long the owner keeps the records before they are deleted. */
export function RetentionField(props: { value: number; onChange(days: number): void }) {
  const { t } = useI18n();
  const days = (n: number) => fill(t('sharing.form.days'), { n });
  const { choices, selected } = numberChoices(RETENTION_DAYS, props.value, '', days);
  return (
    <SelectField
      label={t('sharing.form.retention')}
      value={selected}
      options={choices}
      onChange={(v) => props.onChange(numberOrNull(v) ?? props.value)}
    />
  );
}
