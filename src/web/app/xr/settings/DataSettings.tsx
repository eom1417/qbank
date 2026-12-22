import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { AccountDeletionResponse } from '../../../../contracts/portability.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Dialog } from '../../../design-system/components/xr/core/Dialog.js';
import { InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import { Download, FolderTree, Trash2 } from '../../../design-system/components/xr/core/icons.js';
import { SelectField, TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { LocalBackups } from '../../../capabilities/backup/xr/LocalBackups.js';
import { useSession } from '../../../capabilities/identity/session.js';
import { fetchBanks } from '../../../capabilities/library/api.js';
import { exportUrl, reportUrl } from '../../../capabilities/portability/api.js';
import { useAccountDeletion } from '../../../capabilities/portability/use-account-deletion.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';

const listBanks = () => fetchBanks();
const day = (offset: number) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);

/** The last 30 days of sessions as a readable report (FR-18-002). */
function ReportLink() {
  const { t, locale } = useI18n();
  const href = reportUrl(day(-30), day(0), locale);
  return (
    <a href={href} download={true}>
      {t('xr.data.report')}
    </a>
  );
}

/** A bank as a ZIP the learner keeps (FR-18-001), and the last 30 days as a report (FR-18-002). */
function Exports() {
  const { t } = useI18n();
  const { state } = useQuery(listBanks);
  const banks = state.status === 'ready' ? state.data.banks : [];
  const [bank, setBank] = useState('');
  const chosen = bank || (banks[0]?.id ?? '');
  const none = chosen === '';
  const picker = banks.length !== 0 && (
    <SelectField
      label={t('xr.data.bank')}
      value={chosen}
      options={banks.map((b) => ({ value: b.id, label: b.name }))}
      onChange={setBank}
    />
  );
  const download = () => window.location.assign(exportUrl(chosen, []));
  return (
    <div className="x-form">
      {picker}
      <div className="x-actions">
        <Button icon={Download} disabled={none} onClick={download}>
          {t('xr.data.export')}
        </Button>
        <ReportLink />
      </div>
    </div>
  );
}

function DeletionSteps({ report }: { report: AccountDeletionResponse }) {
  const { t } = useI18n();
  return (
    <ul className="x-hint">
      {report.steps.map((s) => {
        const result = s.done ? 'deleteAccount.done' : 'deleteAccount.notDone';
        const step = `deleteAccount.step.${s.step}` as const;
        return (
          <li key={s.step}>
            {t(step)}: {t(result)}
          </li>
        );
      })}
    </ul>
  );
}

/** Deleting everything is never one click: the scope first, then a typed word (UI-27). */
function DeleteAccount({ open, onClose }: { open: boolean; onClose(): void }) {
  const { t } = useI18n();
  const word = t('xr.data.word');
  const [typed, setTyped] = useState('');
  const { report, run } = useAccountDeletion();
  const locked = typed !== word || run.busy;
  const failed = report !== null && !report.complete;
  const footer = (
    <>
      <Button onClick={onClose}>{t('xr.data.keep')}</Button>
      <Button variant="danger" disabled={locked} onClick={() => void run.run()}>
        {t('xr.data.delete')}
      </Button>
    </>
  );
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('xr.data.delete.title')}
      closeLabel={t('xr.close')}
      size="small"
      footer={footer}
    >
      <p>{t('deleteAccount.lead')}</p>
      <TextField label={fill(t('xr.data.type'), { word })} value={typed} onChange={setTyped} />
      {report && <DeletionSteps report={report} />}
      {failed && <InlineStatus tone="danger">{t('deleteAccount.incomplete')}</InlineStatus>}
      {run.error && <InlineStatus tone="danger">{t(run.error)}</InlineStatus>}
    </Dialog>
  );
}

/** Export and account deletion; on a local install, its full backups too (M17.2). */
export function DataSettings() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { mode } = useSession();
  const [deleting, setDeleting] = useState(false);
  return (
    <>
      <PageSection title={t('xr.data.title')}>
        <p className="x-hint">{t(mode === 'local' ? 'xr.data.originals' : 'xr.data.kept')}</p>
        <Exports />
        <div className="x-actions">
          <Button
            variant="quiet"
            icon={FolderTree}
            onClick={() => void navigate('/library/classification')}
          >
            {t('xr.bank.manageClasses')}
          </Button>
        </div>
        <div className="x-actions">
          <Button variant="quiet" icon={Trash2} onClick={() => setDeleting(true)}>
            {t('xr.data.delete.open')}
          </Button>
        </div>
        <DeleteAccount open={deleting} onClose={() => setDeleting(false)} />
      </PageSection>
      {mode === 'local' && <LocalBackups />}
    </>
  );
}
