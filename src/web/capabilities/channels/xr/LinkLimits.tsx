import { Switch } from '../../../design-system/components/xr/core/Choice.js';
import { SelectField } from '../../../design-system/components/xr/core/Inputs.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import type { LinkDraft, LinkReveal } from './link-policy.js';

type FieldProps = { draft: LinkDraft; set(patch: Partial<LinkDraft>): void };

function useOptions() {
  const { t } = useI18n();
  return {
    minutes: [
      { value: '0', label: t('xr.share.link.noLimit') },
      { value: '10', label: t('xr.share.link.min10') },
      { value: '20', label: t('xr.share.link.min20') },
      { value: '30', label: t('xr.share.link.min30') },
    ],
    attempts: ['1', '2', '3'].map((v) => ({ value: v, label: v })),
    reveal: [
      { value: 'score' as LinkReveal, label: t('xr.share.link.reveal.score') },
      { value: 'answers' as LinkReveal, label: t('xr.share.link.reveal.answers') },
      { value: 'nothing' as LinkReveal, label: t('xr.share.link.reveal.nothing') },
    ],
  };
}

/** Time (exams only: practice has no clock), attempts, what they see, and their names. */
export function LinkLimits({ draft, set }: FieldProps) {
  const { t } = useI18n();
  const o = useOptions();
  return (
    <>
      {draft.kind === 'exam' && (
        <SelectField
          label={t('xr.share.link.time')}
          value={String(draft.minutes ?? 0)}
          options={o.minutes}
          onChange={(m) => set({ minutes: Number(m) || null })}
        />
      )}
      <SelectField
        label={t('xr.share.link.attempts')}
        value={String(draft.attempts)}
        options={o.attempts}
        onChange={(a) => set({ attempts: Number(a) })}
      />
      <SelectField
        label={t('xr.share.link.reveal')}
        value={draft.reveal}
        options={o.reveal}
        onChange={(reveal) => set({ reveal })}
      />
      <Switch
        label={t('xr.share.link.keepNames')}
        checked={draft.keepNames}
        onChange={(keepNames) => set({ keepNames })}
      />
    </>
  );
}
