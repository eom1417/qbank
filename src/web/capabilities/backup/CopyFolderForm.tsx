import type { CopySettingsResponse } from '../../../contracts/backup.js';
import { Alert, Button, MutedText, Row, Stack, TextField } from '../../design-system/index.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { useCopyFolder } from './use-copy-folder.js';

function Status({ copy }: { copy: CopySettingsResponse }) {
  const { t, locale } = useI18n();
  if (!copy.folder) return <MutedText>{t('backup.copy.none')}</MutedText>;
  if (copy.lastError)
    return (
      <Alert tone="error">
        {t('backup.copy.failed')} ({copy.lastError})
      </Alert>
    );
  const when = copy.lastCopyAt
    ? new Date(copy.lastCopyAt).toLocaleString(locale)
    : t('health.never');
  return (
    <MutedText>
      {t('backup.copy.last')} <bdi>{when}</bdi>
    </MutedText>
  );
}

/** A folder a cloud app syncs (off this computer's QBank data) that receives every backup. */
export function CopyFolderForm() {
  const { t } = useI18n();
  const { copy, folder, setFolder, wanted, save, problem } = useCopyFolder();
  if (!copy) return null;
  return (
    <Stack>
      <TextField
        label={t('backup.copy.label')}
        hint={t('backup.copy.hint')}
        value={folder}
        onChange={(event) => setFolder(event.target.value)}
        error={problem && t(problem)}
      />
      <Row>
        <Button
          variant="secondary"
          busy={save.busy}
          disabled={!wanted}
          onClick={() => void save.run(wanted)}
        >
          {t('backup.copy.save')}
        </Button>
        {copy.folder && (
          <Button variant="ghost" onClick={() => void save.run(null)}>
            {t('backup.copy.stop')}
          </Button>
        )}
      </Row>
      <Status copy={copy} />
    </Stack>
  );
}
