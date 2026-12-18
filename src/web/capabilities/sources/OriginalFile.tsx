import type { SourceListResponse } from '../../../contracts/sources.js';
import { Alert, ConfirmButton, MutedText } from '../../design-system/index.js';
import { useAction } from '../../platform/forms/use-submit.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { deleteOriginal } from './api.js';

interface OriginalFileProps {
  source: SourceListResponse['sources'][number];
  finished: boolean;
  onChange(): void;
}

/** A source's original PDF: when it expires, that it is gone, or deleting it (FR-19-001). */
export function OriginalFile({ source, finished, onChange }: OriginalFileProps) {
  const { t, locale } = useI18n();
  const remove = useAction(async () => {
    await deleteOriginal(source.id);
    onChange();
  });
  return (
    <>
      {source.originalExpiresAt && (
        <MutedText>
          {t('source.originalExpires')}{' '}
          {new Date(source.originalExpiresAt).toLocaleDateString(locale)}
        </MutedText>
      )}
      {!source.hasOriginal && <MutedText>{t('source.original.deleted')}</MutedText>}
      {source.hasOriginal && finished && (
        <ConfirmButton
          label={t('source.original.delete')}
          confirmLabel={t('source.original.confirmDelete')}
          busy={remove.busy}
          onConfirm={() => void remove.run()}
        />
      )}
      {remove.error && <Alert tone="error">{t(remove.error)}</Alert>}
    </>
  );
}
