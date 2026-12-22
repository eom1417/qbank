import type { CopySettingsResponse } from '../../../../contracts/backup.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import { TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { useDates } from '../../../platform/i18n/dates.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { useCopyFolder } from '../use-copy-folder.js';

/** Whether backups are copied off this computer, when last, and whether the last copy failed. */
function CopyState({ copy }: { copy: CopySettingsResponse }) {
  const { t } = useI18n();
  const { moment } = useDates();
  if (!copy.folder) return <p className="x-hint">{t('backup.copy.none')}</p>;
  if (copy.lastError)
    return (
      <InlineStatus tone="danger">{`${t('backup.copy.failed')} (${copy.lastError})`}</InlineStatus>
    );
  const when = copy.lastCopyAt ? moment(copy.lastCopyAt) : t('health.never');
  return <p className="x-hint">{fill(t('xr.gaps6.backup.copied'), { when })}</p>;
}

/** A folder a cloud app syncs (outside QBank's own data) that receives a copy of every backup. */
export function BackupCopyFolder() {
  const { t } = useI18n();
  const { copy, folder, setFolder, wanted, save, problem } = useCopyFolder();
  if (!copy) return null;
  return (
    <div className="x-form">
      <TextField
        label={t('backup.copy.label')}
        hint={t('backup.copy.hint')}
        value={folder}
        error={problem && t(problem)}
        onChange={setFolder}
      />
      <div className="x-actions">
        <Button disabled={!wanted || save.busy} onClick={() => void save.run(wanted)}>
          {t('backup.copy.save')}
        </Button>
        {copy.folder && (
          <Button variant="quiet" disabled={save.busy} onClick={() => void save.run(null)}>
            {t('backup.copy.stop')}
          </Button>
        )}
        {save.error && <InlineStatus tone="danger">{t(save.error)}</InlineStatus>}
      </div>
      <CopyState copy={copy} />
    </div>
  );
}
