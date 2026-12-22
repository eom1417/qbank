import { useCallback } from 'react';
import { useNavigate } from 'react-router';
import type { BankResponse } from '../../../../contracts/library.js';
import { ConfirmDialog } from '../../../design-system/components/xr/core/Confirm.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { deleteBank, fetchDeletionImpact } from '../../portability/api.js';
import { Problem } from './Problem.js';

/** Deleting a bank with the server's own impact spelled out first (FR-19-005, DEC-20). */
export function DeleteBank(props: { bank: BankResponse; open: boolean; onClose(): void }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { bank } = props;
  const load = useCallback(() => fetchDeletionImpact(bank.id), [bank.id]);
  const { state } = useQuery(load);
  const remove = useAction(async () => {
    await deleteBank(bank.id);
    void navigate('/library');
  });
  const impact = state.status === 'ready' ? state.data : null;
  return (
    <>
      <Problem error={remove.error} />
      <ConfirmDialog
        open={props.open}
        title={fill(t('xr.bank.deleteTitle'), { name: bank.name })}
        confirm={t('xr.bank.deleteConfirm')}
        cancel={t('xr.bank.keep')}
        tone="danger"
        disabled={!impact}
        onConfirm={() => void remove.run()}
        onClose={props.onClose}
      >
        <p>
          {impact
            ? fill(t('xr.bank.deleteBody'), {
                questions: impact.questions,
                books: impact.sources,
                pictures: impact.pictures,
                notes: impact.notes,
                sessions: impact.sessions,
                active: impact.activeSessions,
              })
            : t('common.loading')}
        </p>
      </ConfirmDialog>
    </>
  );
}
