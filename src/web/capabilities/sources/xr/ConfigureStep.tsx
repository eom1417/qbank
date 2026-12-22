import { useI18n } from '../../../platform/i18n/i18n.js';
import { Checkbox } from '../../../design-system/components/xr/core/Choice.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { Clock, ShieldCheck, Sparkles } from '../../../design-system/components/xr/core/icons.js';
import { TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { Segmented } from '../../../design-system/components/xr/core/Segmented.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { fill } from '../../../platform/i18n/fill.js';
import { CapabilitySwitches } from './CapabilitySwitches.js';
import { Approval, AnswersFor, Destination, EditionYears, TierChoice } from './ConfigureExtras.js';
import { CAPABILITIES, type Capability, type SourceKind } from './import-draft.js';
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
          of={CAPABILITIES}
          available={ai.provider !== null}
          isOn={(c) => config.capabilities.includes(c)}
          onToggle={toggle}
        />
        {ai.ai !== null && (
          // Said as soon as anything will be sent: whose terms apply, and what it uses (M27).
          <p className="x-hint">
            {t('ai.disclosure.external')} {t('triage.usage')}
          </p>
        )}
        {ai.pipeline && ai.ai !== null && <TierChoice draft={draft} />}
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
  const kinds = (['book', 'notes', 'exam', 'answers'] as const).map((value: SourceKind) => ({
    value,
    label: t(`xr.imp.kind.${value}`),
  }));
  const set = (patch: Partial<ImportConfig>) => setConfig({ ...config, ...patch });
  return (
    <PageSection title={t('xr.imp.configure')}>
      <div className="x-form">
        <Destination draft={draft} />
        <Segmented
          label={t('xr.imp.kind')}
          value={config.kind}
          segments={kinds}
          onChange={(kind) => set({ kind })}
        />
        {config.kind === 'answers' && <AnswersFor draft={draft} />}
        <TextField
          label={t('xr.imp.pages')}
          value={config.pages}
          placeholder={t('xr.imp.pages.all')}
          hint={t('xr.imp.pages.hint')}
          error={draft.pagesValid ? undefined : t('xr.imp.pages.invalid')}
          onChange={(pages) => set({ pages })}
        />
        <EditionYears draft={draft} />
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
      <Approval draft={draft} />
      <Callout icon={Clock}>{t('xr.imp.retention')}</Callout>
      <Callout icon={ShieldCheck}>{t('xr.imp.private')}</Callout>
    </>
  );
}
