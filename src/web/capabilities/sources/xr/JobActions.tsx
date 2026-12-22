import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { ImportResponse } from '../../../../contracts/sources.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { ConfirmDialog } from '../../../design-system/components/xr/core/Confirm.js';
import { InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import { RotateCcw, X } from '../../../design-system/components/xr/core/icons.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { cancelImport, retryImport } from '../api.js';
import { canCancel, canRetry } from './job-view.js';

interface Props {
  job: ImportResponse;
  onChange(job: ImportResponse): void;
}

/** Retry (same file and settings) and cancel (only before it runs, or while paused). */
export function JobActions({ job, onChange }: Props) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [cancelling, setCancelling] = useState(false);
  const retry = useAction(async () => onChange(await retryImport(job.id, {})));
  const cancel = useAction(async () => {
    await cancelImport(job.id);
    void navigate('/imports');
  });
  const error = retry.error ?? cancel.error;
  return (
    <div className="x-actions">
      {canRetry(job) && (
        <Button
          variant="primary"
          icon={RotateCcw}
          disabled={retry.busy}
          onClick={() => void retry.run()}
        >
          {t('xr.imp.retry')}
        </Button>
      )}
      {canCancel(job) && (
        <Button variant="quiet" icon={X} onClick={() => setCancelling(true)}>
          {t('xr.imp.cancel.open')}
        </Button>
      )}
      {error && <InlineStatus tone="danger">{t(error)}</InlineStatus>}
      <ConfirmDialog
        open={cancelling}
        title={t('xr.imp.cancel.title')}
        confirm={t('xr.imp.cancel.confirm')}
        cancel={t('xr.imp.cancel.keep')}
        tone="danger"
        onConfirm={() => void cancel.run()}
        onClose={() => setCancelling(false)}
      >
        <p>{t('xr.imp.cancel.body')}</p>
      </ConfirmDialog>
    </div>
  );
}
