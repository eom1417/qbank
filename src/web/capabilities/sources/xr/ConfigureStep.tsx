import { Checkbox } from '../../../design-system/components/xr/core/Choice.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { Clock, ShieldCheck, Sparkles } from '../../../design-system/components/xr/core/icons.js';
import { SelectField, TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { Segmented } from '../../../design-system/components/xr/core/Segmented.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { CapabilitySwitches } from './CapabilitySwitches.js';
import type { Capability, SourceKind } from './import-draft.js';
import type { ImportConfig, ImportDraft } from './use-import-draft.js';

interface Props {
  draft: ImportDraft;
}

/** Every capability listed, each off until turned on for this import (DEC-48/54). */
function AiPanel({ draft }: Props) {
  const { t } = useI18n();
  const { config, setConfig, ai } = draft;
  const toggle = (c: Capability, on: boolean) =>
    setConfig({
      ...config,
      capabilities: on ? [...config.capabilities, c] : config.capabilities.filter((x) => x !== c),
    });
  const line = ai.provider
    ? fill(t('xr.imp.ai.provider'), { provider: ai.provider })
    : t('xr.imp.ai.none');
  return (
    <PageSection title={t('xr.imp.ai')}>
      <Callout icon={Sparkles}>{line}</Callout>
      <div className="x-form">
        <CapabilitySwitches
          available={ai.provider !== null}
          isOn={(c) => config.capabilities.includes(c)}
          onToggle={toggle}
        />
        {ai.consentNeeded && (
          <Checkbox
            label={t('xr.imp.ai.consent')}
            checked={config.consent}
            onChange={(consent) => setConfig({ ...config, consent })}
          />
        )}
      </div>
    </PageSection>
  );
}

function SourceFields({ draft }: Props) {
  const { t } = useI18n();
  const { config, setConfig } = draft;
  const banks = (draft.banks ?? []).map((b) => ({ value: b.id, label: b.name }));
  const kinds = (['book', 'notes', 'exam'] as const).map((value: SourceKind) => ({
    value,
    label: t(`xr.imp.kind.${value}`),
  }));
  const set = (patch: Partial<ImportConfig>) => setConfig({ ...config, ...patch });
  const noBank = draft.banks !== null && banks.length === 0;
  return (
    <PageSection title={t('xr.imp.configure')}>
      <div className="x-form">
        <SelectField
          label={t('xr.imp.bank')}
          hint={noBank ? t('xr.imp.bank.none') : undefined}
          value={config.bankId}
          options={banks}
          onChange={(bankId) => set({ bankId })}
        />
        <Segmented
          label={t('xr.imp.kind')}
          value={config.kind}
          segments={kinds}
          onChange={(kind) => set({ kind })}
        />
        <TextField
          label={t('xr.imp.pages')}
          value={config.pages}
          placeholder={t('xr.imp.pages.all')}
          hint={t('xr.imp.pages.hint')}
          error={draft.pagesValid ? undefined : t('xr.imp.pages.invalid')}
          onChange={(pages) => set({ pages })}
        />
        <Checkbox
          label={t('xr.imp.rights')}
          hint={t('xr.imp.rights.patient')}
          checked={config.rights}
          onChange={(rights) => set({ rights })}
        />
      </div>
    </PageSection>
  );
}

/** Step 2: where the questions go and what the source is; rights confirmation required. */
export function ConfigureStep({ draft }: Props) {
  const { t } = useI18n();
  return (
    <>
      <SourceFields draft={draft} />
      <AiPanel draft={draft} />
      <Callout icon={Clock}>{t('xr.imp.retention')}</Callout>
      <Callout icon={ShieldCheck}>{t('xr.imp.private')}</Callout>
    </>
  );
}
