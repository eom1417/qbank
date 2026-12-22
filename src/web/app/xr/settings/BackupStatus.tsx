import { Button } from '../../../design-system/components/xr/core/Button.js';
import { InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import { Archive } from '../../../design-system/components/xr/core/icons.js';
import { useBackups } from '../../../capabilities/backup/use-backups.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';

/**
 * This install's daily backups (M17.2, local mode only): when the last one was made, and one
 * more now. Restoring stays with the backups' own screen.
 */
export function BackupStatus() {
  const { t, locale } = useI18n();
  const { state, now } = useBackups();
  const backups = state.status === 'ready' ? state.data.backups : [];
  const latest = backups.reduce<(typeof backups)[number] | undefined>(
    (best, b) => (best && best.createdAt >= b.createdAt ? best : b),
    undefined,
  );
  const when = latest && new Date(latest.createdAt).toLocaleString(locale);
  return (
    <div className="x-form">
      <p className="x-hint">{when ? fill(t('xr.data.backedUp'), { when }) : t('backup.none')}</p>
      <div className="x-actions">
        <Button icon={Archive} disabled={now.busy} onClick={() => void now.run()}>
          {t('backup.now.make')}
        </Button>
        {now.error && <InlineStatus tone="danger">{t(now.error)}</InlineStatus>}
      </div>
    </div>
  );
}
