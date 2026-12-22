import { useState } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { ConfirmDialog } from '../../../design-system/components/xr/core/Confirm.js';
import { FileDrop } from '../../../design-system/components/xr/core/Fields.js';
import {
  InlineStatus,
  ProgressUnknown,
} from '../../../design-system/components/xr/core/Feedback.js';
import { PageSection, Row, Rows } from '../../../design-system/components/xr/shell/AppShell.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { AiSuggestion, useRepairs } from './AiSuggestion.js';
import type { EditorSource } from './OriginalPage.js';
import { needsFile, OPERATIONS, unavailable, type OperationId } from './operations.js';
import type { Editor } from './use-editor.js';
import type { SourceJob } from './use-source-job.js';

interface AskProps {
  picked: OperationId | null;
  source: EditorSource;
  onRun(id: OperationId, file: File | null): void;
  onClose(): void;
}

/** Each operation asks before it runs; reading again without the original asks for the PDF. */
function Ask({ picked, source, onRun, onClose }: AskProps) {
  const { t } = useI18n();
  const [file, setFile] = useState<File | null>(null);
  if (!picked) return null;
  const upload = needsFile(picked, source);
  return (
    <ConfirmDialog
      open
      title={t(`xr.imp.op.${picked}`)}
      confirm={t(`xr.imp.op.${picked}`)}
      cancel={t('xr.imp.op.cancel')}
      disabled={upload && file === null}
      onConfirm={() => onRun(picked, file)}
      onClose={onClose}
    >
      <p>{t(`xr.imp.op.${picked}.what`)}</p>
      {upload && (
        <FileDrop
          title={file ? file.name : t('xr.imp.op.reread.file')}
          hint={t('xr.imp.op.reread.same')}
          action={t('xr.imp.drop.choose')}
          accept=".pdf,application/pdf"
          onFiles={(files) => setFile(files[0] ?? null)}
        />
      )}
    </ConfirmDialog>
  );
}

interface Props {
  ed: Editor;
  jobs: SourceJob;
  source: EditorSource;
}

/**
 * The six repair operations side by side, each with one sentence on what it really changes, so
 * they are never confused. Each asks before it runs.
 */
export function EditorOperations({ ed, jobs, source }: Props) {
  const { t } = useI18n();
  const [picked, setPicked] = useState<OperationId | null>(null);
  const repairs = useRepairs(ed, jobs);
  const busy = jobs.start.busy || repairs.busy;
  const run = (id: OperationId, file: File | null) => {
    setPicked(null);
    if (id === 'reassemble' || id === 'enhance') void repairs.run(id);
    else void jobs.start.run(id === 'reread' ? jobs.reread(file) : jobs[id]);
  };
  const aside = (id: OperationId, blocked: boolean) =>
    busy && repairs.running === id ? (
      <ProgressUnknown label={t('xr.imp.op.running')} />
    ) : (
      <Button size="compact" disabled={blocked || busy} onClick={() => setPicked(id)}>
        {t('xr.imp.op.run')}
      </Button>
    );
  const needs = { source, ai: jobs.provider !== null };
  const error = jobs.start.error ?? repairs.error;
  return (
    <PageSection title={t('xr.imp.op.title')}>
      <Rows label={t('xr.imp.op.title')}>
        {OPERATIONS.map((id) => {
          const blocked = unavailable(id, needs);
          const meta = blocked ? t(blocked) : t(`xr.imp.op.${id}.what`);
          return (
            <Row
              key={id}
              title={t(`xr.imp.op.${id}`)}
              meta={meta}
              aside={aside(id, blocked !== null)}
            />
          );
        })}
      </Rows>
      {error && <InlineStatus tone="danger">{t(error)}</InlineStatus>}
      <AiSuggestion ed={ed} repairs={repairs} />
      <Ask picked={picked} source={source} onRun={run} onClose={() => setPicked(null)} />
    </PageSection>
  );
}
