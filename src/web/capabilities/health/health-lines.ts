import type { HealthResponse } from '../../../contracts/health.js';
import type { MessageKey } from '../../platform/i18n/i18n.js';

const GB = 1024 * 1024 * 1024;

export interface HealthLine {
  key: string;
  ok: boolean;
  label: string;
  detail: string;
}

type T = (key: MessageKey) => string;

function aiDetail(health: HealthResponse, t: T) {
  return health.aiHost === 'reachable'
    ? `${health.aiReady} ${t('health.ai.ready')}`
    : t(`health.ai.${health.aiHost}`);
}

function importLine(health: HealthResponse, t: T): HealthLine {
  const failed = health.lastFailedImport;
  const how = failed?.stage === 'failed' ? 'health.imports.failed' : 'health.imports.partial';
  const detail = failed ? `${t(how)} ${failed.fileName}` : t('health.imports.fine');
  return { key: 'imports', ok: failed === null, label: t('health.imports'), detail };
}

/**
 * One line per part of the install (M17.3): whether it is fine, what it is and its detail. The
 * disk and backup lines appear only where the install has them; `when` formats a time or never.
 */
export function healthLines(health: HealthResponse, t: T, when: (iso: string) => string) {
  const lines: HealthLine[] = [
    {
      key: 'ai',
      ok: health.aiHost !== 'unreachable',
      label: t('health.ai'),
      detail: aiDetail(health, t),
    },
  ];
  if (health.diskFreeBytes !== null)
    lines.push({
      key: 'disk',
      ok: !health.problems.includes('disk_low'),
      label: t('health.disk'),
      detail: `${(health.diskFreeBytes / GB).toFixed(1)} GB ${t('health.disk.free')}`,
    });
  if (health.backups)
    lines.push({
      key: 'backup',
      ok: !health.problems.includes('backup_old'),
      label: t('health.backup'),
      detail: health.lastBackupAt ? when(health.lastBackupAt) : t('health.never'),
    });
  return [...lines, importLine(health, t)];
}
