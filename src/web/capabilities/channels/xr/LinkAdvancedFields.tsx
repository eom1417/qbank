import type { SharePolicy } from '../../../../contracts/sharing.js';
import { Checkbox, Switch } from '../../../design-system/components/xr/core/Choice.js';
import { SelectField, TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { numberChoices, numberOrNull } from '../policy-form.js';
import { PASS_PERCENT } from '../rule-options.js';
import { codeIssue, scheduleIssue, type LinkAdvanced } from './link-advanced.js';
import type { LinkDraft } from './link-policy.js';
import { Advanced, PresenterField, RetentionField, ScheduleFields } from './PolicyFields.js';

type Patch = (patch: Partial<LinkAdvanced>) => void;
type Props = { advanced: LinkAdvanced; set: Patch };

/** Anyone with the link, or the link and a code given with it; and whether an ID is asked. */
function AccessFields({ advanced, set }: Props) {
  const { t } = useI18n();
  const options = [
    { value: 'open' as const, label: t('sharing.form.access.open') },
    { value: 'code' as const, label: t('sharing.form.access.code') },
  ];
  const issue = codeIssue(advanced);
  return (
    <>
      <SelectField
        label={t('sharing.form.access')}
        value={advanced.access}
        options={options}
        onChange={(access) => set({ access })}
      />
      {advanced.access === 'code' && (
        <TextField
          label={t('sharing.form.code')}
          hint={t('sharing.form.code.hint')}
          autoComplete="off"
          value={advanced.code}
          error={issue ? t(issue) : undefined}
          onChange={(code) => set({ code })}
        />
      )}
      <Switch
        label={t('sharing.form.askId')}
        checked={advanced.askId}
        onChange={(askId) => set({ askId })}
      />
    </>
  );
}

/** An exam's own rules: pass mark, forward only, and keeping its questions reserved. */
function ExamFields({ advanced, set }: Props) {
  const { t } = useI18n();
  const pass = numberChoices(
    PASS_PERCENT,
    advanced.passPercent,
    t('sharing.form.none'),
    (n) => `${n}%`,
  );
  const navigation = [
    { value: 'free' as const, label: t('sharing.form.navigation.free') },
    { value: 'forward' as const, label: t('sharing.form.navigation.forward') },
  ];
  return (
    <>
      <SelectField
        label={t('sharing.form.pass')}
        value={pass.selected}
        options={pass.choices}
        onChange={(v) => set({ passPercent: numberOrNull(v) })}
      />
      <SelectField
        label={t('sharing.form.navigation')}
        value={advanced.navigation}
        options={navigation}
        onChange={(v) => set({ navigation: v })}
      />
      <Checkbox
        label={t('sharing.form.reserve')}
        checked={advanced.reserve}
        onChange={(reserve) => set({ reserve })}
      />
    </>
  );
}

interface LinkAdvancedProps {
  draft: LinkDraft;
  /** The policy as it stands (the kind's default retention shows until the owner picks one). */
  policy: SharePolicy;
  set: Patch;
}

/** Everything the server supports beyond the panel's main choices, folded by default. */
export function LinkAdvancedFields({ draft, policy, set }: LinkAdvancedProps) {
  const { t } = useI18n();
  const { advanced } = draft;
  const issue = scheduleIssue(advanced);
  return (
    <Advanced>
      <PresenterField value={advanced.presenter} onChange={(presenter) => set({ presenter })} />
      <AccessFields advanced={advanced} set={set} />
      {draft.kind === 'exam' && <ExamFields advanced={advanced} set={set} />}
      <ScheduleFields
        startsAt={advanced.startsAt}
        endsAt={advanced.endsAt}
        endsLabel="xr.gaps7.link.endsAt"
        error={issue ? t(issue) : undefined}
        onChange={set}
      />
      <RetentionField
        value={policy.records.retentionDays}
        onChange={(retentionDays) => set({ retentionDays })}
      />
    </Advanced>
  );
}
