import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { useState } from 'react';
import type { TransferResponse } from '../../../../contracts/duplicates.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import { ArrowRight, Check, Copy } from '../../../design-system/components/xr/core/icons.js';
import { SelectField } from '../../../design-system/components/xr/core/Inputs.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { transfer } from '../../duplicates/api.js';
import { fetchBanks } from '../../library/api.js';
import { fetchQuestion } from '../../review/api.js';
import type { Editor } from './use-editor.js';

type Mode = 'move' | 'copy';

interface Moved {
  mode: Mode;
  result: TransferResponse;
  bankId: string;
}

const activeBanks = () => fetchBanks();

/** What the server did, with the possible duplicates it found in the other bank. */
function Done({ mode, result, bankId }: Moved) {
  const { t } = useI18n();
  return (
    <p className="x-actions">
      <InlineStatus tone="quiet" icon={Check}>
        {fill(t(`xr.g5.move.done.${mode}`), { n: result.duplicates })}
      </InlineStatus>
      <a href={`/banks/${bankId}`}>{t('xr.g5.move.open')}</a>
    </p>
  );
}

/** Moving or copying this question to another bank, told about duplicates there (FR-03-009). */
export function EditorTransfer({ ed }: { ed: Editor }) {
  const { t } = useI18n();
  const { state } = useQuery(activeBanks);
  const [target, setTarget] = useState('');
  const [done, setDone] = useState<Moved | null>(null);
  const banks =
    state.status === 'ready' ? state.data.banks.filter((b) => b.id !== ed.q.bankId) : [];
  const chosen = target || (banks[0]?.id ?? '');
  const send = useAction(async (mode: Mode) => {
    const result = await transfer({ questionIds: [ed.q.id], targetBankId: chosen, mode });
    setDone({ mode, result, bankId: chosen });
    // A moved question now lives in the other bank: the editor follows the server's copy.
    if (mode === 'move') ed.replace(await fetchQuestion(ed.q.id), null);
  });
  if (state.status !== 'ready') return null;
  if (banks.length === 0)
    return (
      <PageSection title={t('xr.g5.move.title')}>
        <p className="x-hint">{t('xr.g5.move.none')}</p>
      </PageSection>
    );
  return (
    <PageSection title={t('xr.g5.move.title')}>
      <div className="x-form">
        <SelectField
          label={t('xr.g5.move.target')}
          value={chosen}
          options={banks.map((b) => ({ value: b.id, label: b.name }))}
          onChange={setTarget}
        />
        <p className="x-hint">{t('xr.g5.move.what')}</p>
        <div className="x-actions">
          <Button icon={Copy} disabled={send.busy} onClick={() => void send.run('copy')}>
            {t('xr.g5.move.copy')}
          </Button>
          <Button icon={ArrowRight} disabled={send.busy} onClick={() => void send.run('move')}>
            {t('xr.g5.move.move')}
          </Button>
        </div>
        {done && <Done {...done} />}
        {send.error && <InlineStatus tone="danger">{t(send.error)}</InlineStatus>}
      </div>
    </PageSection>
  );
}
