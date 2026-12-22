import { useState } from 'react';
import type { FixSuggestionResponse } from '../../../../contracts/review.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Badge } from '../../../design-system/components/xr/core/Feedback.js';
import { Sparkles } from '../../../design-system/components/xr/core/icons.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { wordDiff } from '../../../platform/text/word-diff.js';
import { fetchPageReading, reassembleQuestion } from '../../review/page-reading-api.js';
import { suggestFix } from '../../review/api.js';
import { letter, type Draft } from './editor-model.js';
import { rolesOf } from './operations.js';
import type { Editor } from './use-editor.js';
import type { SourceJob } from './use-source-job.js';

type Suggested = Extract<FixSuggestionResponse, { outcome: 'suggested' }>;

/** Reassembly from the page's units, and the AI's fix suggestion (shown, never saved alone). */
export function useRepairs(ed: Editor, jobs: SourceJob) {
  const { t } = useI18n();
  const [running, setRunning] = useState<'reassemble' | 'enhance' | null>(null);
  const [suggestion, setSuggestion] = useState<Suggested | null>(null);
  const [note, setNote] = useState<MessageKey | null>(null);
  const reassemble = async () => {
    const reading = await fetchPageReading(ed.q.id);
    const roles = reading.pages.flatMap((p) => rolesOf(p.units));
    if (!reading.available || roles.length === 0) return setNote('xr.imp.op.noUnits');
    const body = { expectedVersion: ed.q.version, roles };
    ed.replace(await reassembleQuestion(ed.q.id, body), t('xr.imp.op.reassemble.done'));
  };
  const enhance = async () => {
    if (!jobs.target) return;
    const result = await suggestFix(ed.q.id, jobs.target);
    if (result.outcome === 'suggested') return setSuggestion(result);
    setNote(
      result.outcome === 'refused' ? 'xr.imp.op.enhance.refused' : 'xr.imp.op.enhance.failed',
    );
  };
  const action = useAction(async (id: 'reassemble' | 'enhance') => {
    setRunning(id);
    setNote(null);
    try {
      await (id === 'reassemble' ? reassemble() : enhance());
    } finally {
      setRunning(null);
    }
  });
  return {
    running,
    busy: action.busy,
    run: action.run,
    error: action.error ?? note,
    suggestion,
    dismiss: () => setSuggestion(null),
  };
}

const textOf = (d: Pick<Draft, 'stem' | 'options'>) =>
  [d.stem, ...d.options.map((o, i) => `${letter(i)}. ${o}`)].join('\n');

/** The suggestion as a word difference from the draft; nothing changes until it is applied. */
export function AiSuggestion({
  ed,
  repairs,
}: {
  ed: Editor;
  repairs: ReturnType<typeof useRepairs>;
}) {
  const { t } = useI18n();
  const s = repairs.suggestion;
  if (!s) return null;
  const next = { stem: s.stem, options: s.options.map((o) => o.text) };
  const apply = () => {
    ed.onDraft(next, true);
    repairs.dismiss();
  };
  return (
    <div className="x-form">
      <Badge icon={Sparkles}>{t('xr.imp.op.enhance.ready')}</Badge>
      <p className="x-diff" aria-label={t('xr.imp.fid.label')}>
        {wordDiff(textOf(ed.draft), textOf(next)).map((w, i) => (
          <span key={i} className="x-diff-word" data-kind={w.kind}>
            {w.text}
          </span>
        ))}
      </p>
      <p className="x-hint">{s.reason}</p>
      <div className="x-actions">
        <Button size="compact" variant="primary" onClick={apply}>
          {t('xr.imp.op.enhance.apply')}
        </Button>
        <Button size="compact" variant="quiet" onClick={repairs.dismiss}>
          {t('xr.imp.op.enhance.dismiss')}
        </Button>
      </div>
    </div>
  );
}
