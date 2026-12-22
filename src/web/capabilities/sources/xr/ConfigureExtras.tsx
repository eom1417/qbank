import type { ModelTier } from '../../../../contracts/sources.js';
import { Checkbox } from '../../../design-system/components/xr/core/Choice.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { TriangleExclamationPoint } from '../../../design-system/components/xr/core/icons.js';
import { SelectField, TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { Segmented } from '../../../design-system/components/xr/core/Segmented.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { NEW_BANK } from '../destination.js';
import { useOfferedTiers } from '../use-offered-tiers.js';
import { useAnswerableSources } from '../use-answerable-sources.js';
import { yearOf } from './import-draft.js';
import type { ImportConfig, ImportDraft } from './use-import-draft.js';

interface Props {
  draft: ImportDraft;
}

const useSet = (draft: ImportDraft) => (patch: Partial<ImportConfig>) =>
  draft.setConfig({ ...draft.config, ...patch });

/** Where the questions go: one of the owner's banks, or a new one named here (FR-04-003). */
export function Destination({ draft }: Props) {
  const { t } = useI18n();
  const set = useSet(draft);
  const { config } = draft;
  const banks = [
    ...(draft.banks ?? []).map((b) => ({ value: b.id, label: b.name })),
    { value: NEW_BANK, label: t('xr.g5.dest.new') },
  ];
  return (
    <>
      <SelectField
        label={t('xr.imp.bank')}
        value={config.bankId}
        options={banks}
        onChange={(bankId) => set({ bankId })}
      />
      {config.bankId === NEW_BANK && (
        <TextField
          label={t('xr.g5.dest.name')}
          value={config.newBank}
          onChange={(newBank) => set({ newBank })}
        />
      )}
    </>
  );
}

/** For an answer-key file: which of the bank's question files it answers (M6.3, JY-03). */
export function AnswersFor({ draft }: Props) {
  const { t } = useI18n();
  const set = useSet(draft);
  const bankId = draft.config.bankId === NEW_BANK ? '' : draft.config.bankId;
  const sources = useAnswerableSources(bankId);
  const options = [
    { value: '', label: t('xr.g5.answers.pick') },
    ...sources.map((s) => ({ value: s.id, label: s.fileName })),
  ];
  return (
    <SelectField
      label={t('xr.g5.answers')}
      hint={t(sources.length === 0 ? 'xr.g5.answers.none' : 'xr.g5.answers.hint')}
      value={draft.config.answersFor}
      options={options}
      onChange={(answersFor) => set({ answersFor })}
    />
  );
}

/** Each chosen book's edition year (M42); empty keeps the year read from the file name. */
export function EditionYears({ draft }: Props) {
  const { t } = useI18n();
  const books = draft.files.filter((f) => f.file !== null);
  if (books.length === 0) return null;
  return (
    <fieldset className="x-form">
      <legend className="x-field-label">{t('xr.g5.year')}</legend>
      {books.map((f) => (
        <TextField
          key={f.key}
          label={fill(t('xr.g5.year.of'), { name: f.name })}
          value={f.year}
          placeholder={t('xr.g5.year.auto')}
          error={yearOf(f.year) ? undefined : t('xr.g5.year.invalid')}
          onChange={(year) => draft.set(f.key, { year })}
        />
      ))}
    </fieldset>
  );
}

/** "Light" or "Strong", among the approved models the provider offers (Q14). */
export function TierChoice({ draft }: Props) {
  const { t } = useI18n();
  const set = useSet(draft);
  const tier = draft.config.tier;
  const tiers = useOfferedTiers(draft.ai.view, tier, (next) => set({ tier: next }));
  if (!tiers) return null;
  if (tiers.length === 0) return <p className="x-hint">{t('xr.g5.tier.none')}</p>;
  return (
    <Segmented<ModelTier>
      label={t('xr.g5.tier')}
      value={tier}
      segments={tiers.map((value) => ({ value, label: t(`xr.g5.tier.${value}`) }))}
      onChange={(next) => set({ tier: next })}
    />
  );
}

const KNOWN_REASONS = new Set(['over_page_limit', 'over_cost_limit', 'cost_unknown']);
const reasonKey = (reason: string) => `xr.g5.approve.${reason}` as MessageKey;

/** The server asks the owner to approve this AI use first (DEC-18), with its reasons. */
export function Approval({ draft }: Props) {
  const { t } = useI18n();
  const set = useSet(draft);
  if (!draft.approval) return null;
  const why = draft.approval.map((r) => (KNOWN_REASONS.has(r) ? t(reasonKey(r)) : r)).join(' · ');
  return (
    <PageSection title={t('xr.g5.approve.title')}>
      <Callout icon={TriangleExclamationPoint} tone="warning">
        {fill(t('xr.g5.approve.why'), { why })}
      </Callout>
      <Checkbox
        label={t('xr.g5.approve.ok')}
        checked={draft.config.approved}
        onChange={(approved) => set({ approved })}
      />
    </PageSection>
  );
}
