import { Alert, Button, MutedText, Stack } from '../../design-system/index.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { TriageFields } from '../providers/TriageFields.js';
import { useTriageChoice } from '../providers/use-triage-choice.js';
import { recheckSource } from './api.js';
import { useJobStart } from './use-job-start.js';

/**
 * "Check again with AI" on one source (DEC-33): the same AI choice as an import, then its
 * report. The file is not read again, so it works after the original was deleted.
 */
export function RecheckPanel({ sourceId }: { sourceId: string }) {
  const { t } = useI18n();
  const triage = useTriageChoice();
  const { open, setOpen, start } = useJobStart(async () =>
    triage.request ? recheckSource(sourceId, triage.request) : null,
  );
  if (!open)
    return (
      <Button variant="secondary" onClick={() => setOpen(true)}>
        {t('triage.recheck')}
      </Button>
    );
  return (
    <Stack>
      <MutedText>{t('triage.recheck.lead')}</MutedText>
      <TriageFields state={triage} />
      <Button disabled={!triage.request} busy={start.busy} onClick={() => void start.run()}>
        {t('triage.recheck.start')}
      </Button>
      {start.error && <Alert tone="error">{t(start.error)}</Alert>}
    </Stack>
  );
}
