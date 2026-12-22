import type { RevealLevel } from '../../../../contracts/sharing.js';
import { SelectField } from '../../../design-system/components/xr/core/Inputs.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { levelKey } from '../policy-sentences.js';
import { numberChoices, numberOrNull } from '../policy-form.js';
import { BATCHES_PER_DAY, REVEAL_HOURS, SIZE_AGENT } from '../rule-options.js';
import type { ShareDraft } from '../use-share-draft.js';
import { Advanced, PresenterField, RetentionField, ScheduleFields } from './PolicyFields.js';

interface NumberProps {
  label: string;
  value: number | null;
  options: readonly (number | null)[];
  noneLabel: string;
  onChange(value: number | null): void;
  error?: string | undefined;
}

/** One numeric rule picked from a short list; "none" stands for null. */
function NumberChoice({ value, options, noneLabel, onChange, ...rest }: NumberProps) {
  const { choices, selected } = numberChoices(options, value, noneLabel);
  return (
    <SelectField
      {...rest}
      value={selected}
      options={choices}
      onChange={(v) => onChange(numberOrNull(v))}
    />
  );
}

const LEVELS: readonly RevealLevel[] = ['answers', 'explained'];
const WHEN = ['immediately', 'after_hours', 'after_end'] as const;

interface RuleProps {
  draft: ShareDraft;
  errors: Record<string, string>;
}

/** When the right answers go out to the program, and how much of them. */
function RevealRules({ draft, errors }: RuleProps) {
  const { t } = useI18n();
  const { level, when, hours } = draft.policy.reveal;
  const levels = LEVELS.map((value) => ({ value, label: t(levelKey('agent', value)) }));
  const whens = WHEN.map((value) => ({ value, label: t(`sharing.form.when.${value}`) }));
  const later = when === 'after_hours';
  return (
    <>
      <SelectField
        label={t('sharing.form.level')}
        value={level}
        options={levels}
        error={errors['reveal.level']}
        onChange={(value) => draft.set('reveal', { level: value })}
      />
      <SelectField
        label={t('sharing.form.when')}
        value={when}
        options={whens}
        error={errors['reveal.when']}
        onChange={(value) =>
          draft.set('reveal', { when: value, hours: value === 'after_hours' ? (hours ?? 6) : null })
        }
      />
      {later && (
        <NumberChoice
          label={t('sharing.form.hours')}
          value={hours}
          options={REVEAL_HOURS}
          noneLabel={t('sharing.form.none')}
          error={errors['reveal.hours']}
          onChange={(n) => draft.set('reveal', { hours: n })}
        />
      )}
    </>
  );
}

/** An agent's amounts: questions per batch, batches a day, and what follows the last one. */
export function AgentRules({ draft, errors }: RuleProps) {
  const { t } = useI18n();
  const { content, limits } = draft.policy;
  const whenDone = [
    { value: 'restart' as const, label: t('sharing.card.whenDone.restart') },
    { value: 'stop' as const, label: t('sharing.card.whenDone.stop') },
  ];
  return (
    <>
      <NumberChoice
        label={t('sharing.form.size.agent')}
        value={content.size}
        options={SIZE_AGENT}
        noneLabel={t('sharing.form.none')}
        error={errors['content.size']}
        onChange={(size) => draft.set('content', { size: size ?? 1 })}
      />
      <NumberChoice
        label={t('sharing.form.batches')}
        value={limits.batchesPerDay}
        options={BATCHES_PER_DAY}
        noneLabel={t('sharing.form.unlimited')}
        error={errors['limits.batchesPerDay']}
        onChange={(n) => draft.set('limits', { batchesPerDay: n })}
      />
      <SelectField
        label={t('sharing.form.whenDone')}
        value={content.whenDone}
        options={whenDone}
        error={errors['content.whenDone']}
        onChange={(value) => draft.set('content', { whenDone: value })}
      />
      <RevealRules draft={draft} errors={errors} />
    </>
  );
}

interface AdvancedProps extends RuleProps {
  open: boolean;
  onToggle(): void;
}

/** A key's advanced rules: who presents it, when it works, and what the owner keeps. */
export function AgentAdvanced({ draft, errors, open, onToggle }: AdvancedProps) {
  const { t } = useI18n();
  const { presenter, limits, records } = draft.policy;
  const identify = [
    { value: 'named' as const, label: t('sharing.form.identify.named') },
    { value: 'anonymous' as const, label: t('sharing.form.identify.anonymous') },
  ];
  const sync = (next: boolean) => next !== open && onToggle();
  return (
    <Advanced open={open} onToggle={sync}>
      <PresenterField
        value={presenter}
        onChange={(value) => draft.setPolicy((p) => ({ ...p, presenter: value }))}
      />
      <ScheduleFields
        startsAt={limits.startsAt}
        endsAt={limits.endsAt}
        error={errors['limits.endsAt']}
        onChange={(patch) => draft.set('limits', patch)}
      />
      <SelectField
        label={t('sharing.form.identify')}
        value={records.identify}
        options={identify}
        onChange={(value) => draft.set('records', { identify: value })}
      />
      <RetentionField
        value={records.retentionDays}
        onChange={(retentionDays) => draft.set('records', { retentionDays })}
      />
    </Advanced>
  );
}
