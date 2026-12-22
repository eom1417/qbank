import {
  Alert,
  Card,
  ConfirmButton,
  MutedText,
  Stack,
  Subtitle,
} from '../../design-system/index.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { useAccountDeletion } from './use-account-deletion.js';

/** Deleting everything (UI-27, FR-19-006, FR-19-007): the scope said first, then each step's real result. */
export function AccountDeletionCard() {
  const { t } = useI18n();
  const { report, run } = useAccountDeletion();
  return (
    <Card>
      <Stack>
        <Subtitle>{t('deleteAccount.title')}</Subtitle>
        <MutedText>{t('deleteAccount.lead')}</MutedText>
        <ConfirmButton
          label={t('deleteAccount.button')}
          confirmLabel={t('deleteAccount.confirm')}
          busy={run.busy}
          onConfirm={() => void run.run()}
        />
        {run.error && <Alert tone="error">{t(run.error)}</Alert>}
        {report?.steps.map((s) => (
          <MutedText key={s.step}>
            {t(`deleteAccount.step.${s.step}`)}:{' '}
            {t(s.done ? 'deleteAccount.done' : 'deleteAccount.notDone')}
          </MutedText>
        ))}
        {report && !report.complete && <Alert tone="error">{t('deleteAccount.incomplete')}</Alert>}
      </Stack>
    </Card>
  );
}
