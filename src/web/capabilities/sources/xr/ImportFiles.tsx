import { Button } from '../../../design-system/components/xr/core/Button.js';
import { FileDrop } from '../../../design-system/components/xr/core/Fields.js';
import {
  InlineStatus,
  ProgressUnknown,
} from '../../../design-system/components/xr/core/Feedback.js';
import { CircleX, X } from '../../../design-system/components/xr/core/icons.js';
import { Row, Rows } from '../../../design-system/components/xr/shell/AppShell.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { useSession } from '../../identity/session.js';
import type { ImportDraft, Picked } from './use-import-draft.js';

/**
 * A chosen file: why it cannot go, sending (the browser reports no byte count, so no number is
 * shown), or ready; the size is the file's own.
 */
function FileStatus({ file }: { file: Picked }) {
  const { t } = useI18n();
  if (file.problem)
    return (
      <InlineStatus tone="danger" icon={CircleX}>
        {t(file.problem)}
      </InlineStatus>
    );
  if (file.sending)
    return <ProgressUnknown label={fill(t('xr.imp.file.sending'), { name: file.name })} />;
  if (!file.file) return <span className="x-hint">{t('xr.imp.file.sample')}</span>;
  const mb = (file.file.size / 1024 / 1024).toFixed(1);
  return <span className="x-hint x-tnum">{fill(t('xr.imp.file.ready'), { mb })}</span>;
}

function FileRows({ draft }: { draft: ImportDraft }) {
  const { t } = useI18n();
  const remove = (f: Picked) => (
    <Button
      size="compact"
      variant="quiet"
      icon={X}
      disabled={f.sending}
      aria-label={fill(t('xr.imp.file.remove'), { name: f.name })}
      onClick={() => draft.remove(f.key)}
    />
  );
  return (
    <Rows label={t('xr.imp.file.chosen')}>
      {draft.files.map((f) => (
        <Row
          key={f.key}
          title={<bdi>{f.name}</bdi>}
          meta={<FileStatus file={f} />}
          aside={remove(f)}
        />
      ))}
    </Rows>
  );
}

/** Step 1: chosen files, checked before they are sent, each with its own state. */
export function FilesStep({ draft }: { draft: ImportDraft }) {
  const { t } = useI18n();
  const { maxUploadMb } = useSession();
  const sample = draft.files.some((f) => f.file === null);
  return (
    <>
      <FileDrop
        title={t('xr.imp.drop')}
        hint={fill(t('xr.imp.drop.hint'), { mb: maxUploadMb ?? '…' })}
        action={t('xr.imp.drop.choose')}
        accept=".pdf,application/pdf,image/*"
        onFiles={draft.add}
      />
      <div className="x-actions">
        <Button
          variant="quiet"
          disabled={sample}
          onClick={() => draft.addSample(t('xr.imp.sample.name'))}
        >
          {t('xr.imp.sample')}
        </Button>
      </div>
      <FileRows draft={draft} />
    </>
  );
}
