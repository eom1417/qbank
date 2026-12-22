import type { RestorePreviewResponse } from '../../../../contracts/backup.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Dialog } from '../../../design-system/components/xr/core/Dialog.js';
import { Callout, InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import {
  RotateCcw,
  TriangleExclamationPoint,
} from '../../../design-system/components/xr/core/icons.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { useRestore } from '../use-restore.js';

type Summary = RestorePreviewResponse['now'];

function Counts({ label, counts }: { label: string; counts: Summary }) {
  const { t } = useI18n();
  return <p className="x-hint">{fill(t('xr.gaps6.backup.counts'), { label, ...counts })}</p>;
}

function Preview({ state }: { state: ReturnType<typeof useRestore>['state'] }) {
  const { t } = useI18n();
  if (state.status === 'loading') return <p className="x-hint">{t('common.loading')}</p>;
  if (state.status === 'error') return <InlineStatus tone="danger">{t(state.error)}</InlineStatus>;
  const preview = state.data;
  return (
    <>
      <Counts label={t('backup.inBackup')} counts={preview.backup} />
      <Counts label={t('backup.now')} counts={preview.now} />
      {preview.compatible ? (
        <Callout icon={TriangleExclamationPoint} tone="warning">
          {t('backup.restoreWarning')}
        </Callout>
      ) : (
        <InlineStatus tone="danger">{t('error.backup_too_new')}</InlineStatus>
      )}
    </>
  );
}

/**
 * Restoring one backup (M17.2): what comes back against what is here now, then a deliberate
 * second click. A backup made by a newer QBank cannot be restored here.
 */
export function RestoreDialog({ id, onClose }: { id: string; onClose(): void }) {
  const { t } = useI18n();
  const { state, restore } = useRestore(id);
  const compatible = state.status === 'ready' && state.data.compatible;
  const footer = (
    <>
      <Button onClick={onClose}>{t('xr.close')}</Button>
      <Button
        variant="danger"
        icon={RotateCcw}
        disabled={!compatible || restore.busy}
        onClick={() => void restore.run()}
      >
        {t('backup.restore.confirm')}
      </Button>
    </>
  );
  return (
    <Dialog
      open={true}
      onClose={onClose}
      title={t('backup.restore')}
      closeLabel={t('xr.close')}
      size="small"
      footer={footer}
    >
      <Preview state={state} />
      {restore.error && <InlineStatus tone="danger">{t(restore.error)}</InlineStatus>}
    </Dialog>
  );
}
