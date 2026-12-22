import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { ConfirmDialog } from '../../../design-system/components/xr/core/Confirm.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { archiveRound } from '../rounds-api.js';
import { Problem } from '../../library/xr/Problem.js';

/**
 * The owner ends the round (M45, DEC-53): no new sessions; past ones stay in each member's
 * record. Asked once, with that consequence spelled out.
 */
export function EndRound({ roundId }: { roundId: string }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [asking, setAsking] = useState(false);
  const end = useAction(async () => {
    await archiveRound(roundId);
    void navigate('/study/rounds');
  });
  return (
    <>
      <Button variant="danger" disabled={end.busy} onClick={() => setAsking(true)}>
        {t('rounds.end')}
      </Button>
      <Problem error={end.error} />
      <ConfirmDialog
        open={asking}
        title={t('rounds.end')}
        confirm={t('rounds.end.confirm')}
        cancel={t('xrg1.rounds.cancel')}
        tone="danger"
        onConfirm={() => void end.run()}
        onClose={() => setAsking(false)}
      >
        <p>{t('xrg1.rounds.end.body')}</p>
      </ConfirmDialog>
    </>
  );
}
