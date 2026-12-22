import { useState } from 'react';
import type { ShareSecretResponse } from '../../../../contracts/sharing.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Checkbox } from '../../../design-system/components/xr/core/Choice.js';
import { Dialog } from '../../../design-system/components/xr/core/Dialog.js';
import { Callout, InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import { Info, KeyRound } from '../../../design-system/components/xr/core/icons.js';
import { TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { Segmented } from '../../../design-system/components/xr/core/Segmented.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { Problem } from '../../library/xr/Problem.js';
import { PRESETS, type Preset } from '../presets.js';
import { useShareDraft, type ShareDraft } from '../use-share-draft.js';
import { useSharePublish } from '../use-share-publish.js';
import {
  chapterChoices,
  chosenChapterNames,
  useChapters,
  useExposure,
  type Chapter,
} from '../use-share-scope.js';
import { AgentAdvanced, AgentRules } from './AgentRules.js';
import { PolicyCallout } from './PolicyCallout.js';

/** The two ways a program takes questions: a daily question (n8n) or a plain API/MCP key. */
const AGENT_PRESETS = PRESETS.filter((preset) => preset.kind === 'agent');
type AgentPreset = 'daily' | 'api';

/** Which chapters go out; none chosen means the whole bank. */
function Chapters({ draft, chapters }: { draft: ShareDraft; chapters: readonly Chapter[] }) {
  const { t } = useI18n();
  const choices = chapterChoices(draft, chapters);
  if (choices.length === 0) return null;
  return (
    <fieldset className="x-form">
      <legend className="x-field-label">{t('sharing.form.chapters')}</legend>
      {choices.map((c) => (
        <Checkbox key={c.id} label={<bdi>{c.name}</bdi>} checked={c.checked} onChange={c.toggle} />
      ))}
    </fieldset>
  );
}

/** Before publishing: how much of this choice already went out, or is held by an exam. */
function Exposure({ bankId, draft }: { bankId: string; draft: ShareDraft }) {
  const { t } = useI18n();
  const exposure = useExposure(bankId, draft.policy.content);
  if (!exposure) return null;
  return (
    <Callout icon={Info}>
      <p>{fill(t('sharing.exposure.inScope'), { n: exposure.inScope })}</p>
      {exposure.exposed > 0 && (
        <p>{fill(t('sharing.exposure.exposed'), { n: exposure.exposed })}</p>
      )}
      {exposure.reserved > 0 && (
        <p>{fill(t('sharing.exposure.reserved'), { n: exposure.reserved })}</p>
      )}
    </Callout>
  );
}

/** The rules as the plain sentences the program's people will read, updated live. */
function Preview({ draft, chapters }: { draft: ShareDraft; chapters: readonly Chapter[] }) {
  const names = chosenChapterNames(draft, chapters);
  return <PolicyCallout kind={draft.kind} policy={draft.policy} chapterNames={names} />;
}

interface DraftProps {
  bankId: string;
  preset: Preset;
  onCreated(created: ShareSecretResponse): void;
}

/** The key's rules, its live policy, the rights confirmation, then publish; the key comes once. */
function AgentDraft({ bankId, preset, onCreated }: DraftProps) {
  const { t } = useI18n();
  const draft = useShareDraft(preset);
  const chapters = useChapters(bankId);
  const p = useSharePublish(bankId, draft, onCreated);
  const blank = draft.name.trim() === '';
  return (
    <form className="x-form" onSubmit={p.onSubmit} noValidate>
      <TextField label={t('sharing.form.name')} value={draft.name} onChange={draft.setName} />
      <Chapters draft={draft} chapters={chapters} />
      <AgentRules draft={draft} errors={p.errors} />
      <AgentAdvanced
        draft={draft}
        errors={p.errors}
        open={p.advanced}
        onToggle={p.toggleAdvanced}
      />
      <Exposure bankId={bankId} draft={draft} />
      <Preview draft={draft} chapters={chapters} />
      <Checkbox
        label={t('sharing.form.rights')}
        checked={draft.rights}
        onChange={draft.setRights}
      />
      {p.rightsMissing && (
        <InlineStatus tone="danger">{t('sharing.form.rights.required')}</InlineStatus>
      )}
      {p.showFix && <InlineStatus tone="danger">{t('sharing.form.fix')}</InlineStatus>}
      <Problem error={p.publish.error} />
      <div className="x-actions">
        <Button type="submit" variant="primary" icon={KeyRound} disabled={blank || p.publish.busy}>
          {t('sharing.form.publish')}
        </Button>
      </div>
    </form>
  );
}

interface AgentFormProps {
  bankId: string;
  open: boolean;
  onClose(): void;
  onCreated(created: ShareSecretResponse): void;
}

/** A key for an outside program (API or MCP, DEC-36/39), in a side panel like a new link. */
export function AgentForm({ bankId, open, onClose, onCreated }: AgentFormProps) {
  const { t } = useI18n();
  const [presetId, setPresetId] = useState<AgentPreset>('daily');
  const preset = AGENT_PRESETS.find((p) => p.id === presetId) ?? AGENT_PRESETS[0];
  const segments = AGENT_PRESETS.map((p) => ({
    value: p.id as AgentPreset,
    label: t(`sharing.preset.${p.id}`),
  }));
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('xr.channels.agent.new')}
      closeLabel={t('xr.share.close')}
      variant="drawer"
    >
      <Segmented<AgentPreset>
        label={t('xr.channels.agent.kind')}
        value={presetId}
        segments={segments}
        onChange={setPresetId}
      />
      <p className="x-hint">{t(`sharing.preset.${presetId}.lead`)}</p>
      {open && preset && (
        <AgentDraft key={presetId} bankId={bankId} preset={preset} onCreated={onCreated} />
      )}
    </Dialog>
  );
}
