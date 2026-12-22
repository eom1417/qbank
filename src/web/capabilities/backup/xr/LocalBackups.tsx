import { useState } from 'react';
import type { BackupListResponse } from '../../../../contracts/backup.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import { Archive, RotateCcw } from '../../../design-system/components/xr/core/icons.js';
import { PageSection, Row, Rows } from '../../../design-system/components/xr/shell/AppShell.js';
import { useDates } from '../../../platform/i18n/dates.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { useBackups } from '../use-backups.js';
import { BackupCopyFolder } from './BackupCopyFolder.js';
import { RestoreDialog } from './RestoreDialog.js';

type Backup = BackupListResponse['backups'][number];

const megabytes = (bytes: number) => (bytes / (1024 * 1024)).toFixed(1);

function BackupRows({ backups, onRestore }: { backups: Backup[]; onRestore(id: string): void }) {
  const { t } = useI18n();
  const { moment } = useDates();
  return (
    <Rows label={t('backup.title')}>
      {backups.map((b) => {
        const meta = fill(t('xr.gaps6.backup.meta'), {
          reason: t(`backup.reason.${b.reason}`),
          questions: b.questions,
          size: megabytes(b.sizeBytes),
        });
        const restore = (
          <Button size="compact" icon={RotateCcw} onClick={() => onRestore(b.id)}>
            {t('backup.open')}
          </Button>
        );
        return (
          <Row
            key={b.id}
            icon={Archive}
            title={<bdi>{moment(b.createdAt)}</bdi>}
            meta={meta}
            aside={restore}
          />
        );
      })}
    </Rows>
  );
}

/** When the last backup was made, and one more now; the list below reloads after it. */
function BackUpNow({
  backups,
  now,
}: {
  backups: Backup[];
  now: ReturnType<typeof useBackups>['now'];
}) {
  const { t } = useI18n();
  const { moment } = useDates();
  const latest = backups.reduce<Backup | undefined>(
    (best, b) => (best && best.createdAt >= b.createdAt ? best : b),
    undefined,
  );
  const when = latest && moment(latest.createdAt);
  return (
    <>
      <p className="x-hint">{when ? fill(t('xr.data.backedUp'), { when }) : t('backup.none')}</p>
      <div className="x-actions">
        <Button icon={Archive} disabled={now.busy} onClick={() => void now.run()}>
          {t('backup.now.make')}
        </Button>
        {now.error && <InlineStatus tone="danger">{t(now.error)}</InlineStatus>}
      </div>
    </>
  );
}

/**
 * Every full backup of this install (M17.2, local mode only): one more now, each restorable after
 * a preview, and the folder that receives a copy of each.
 */
export function LocalBackups() {
  const { t } = useI18n();
  const { state, now } = useBackups();
  const [restoring, setRestoring] = useState<string | null>(null);
  const backups = state.status === 'ready' ? state.data.backups : [];
  return (
    <PageSection title={t('backup.title')}>
      <p className="x-hint">{t('backup.lead')}</p>
      <BackUpNow backups={backups} now={now} />
      {backups.length > 0 && <BackupRows backups={backups} onRestore={setRestoring} />}
      <BackupCopyFolder />
      {restoring && <RestoreDialog id={restoring} onClose={() => setRestoring(null)} />}
    </PageSection>
  );
}
