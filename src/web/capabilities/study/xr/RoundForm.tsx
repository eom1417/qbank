import { useCallback, useState } from 'react';
import { useQuery } from '../../../platform/api/use-query.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { Checkbox } from '../../../design-system/components/xr/core/Choice.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { Dialog } from '../../../design-system/components/xr/core/Dialog.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { TriangleExclamationPoint } from '../../../design-system/components/xr/core/icons.js';
import { TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { fetchBanks } from '../../library/api.js';
import { createRound } from '../rounds-api.js';

/**
 * A new round's draft. The weekly sets are what members share (DEC-67), so only the monthly
 * assessment has a size and a time; the weekly size keeps the server's default.
 */
const EMPTY = { name: '', bankIds: [] as string[], monthlySize: '50', monthlyMinutes: '60' };
type Draft = typeof EMPTY;

const WEEKLY_SIZE = 20;

const whole = (text: string, max: number) => {
  const n = Number(text);
  return Number.isInteger(n) && n >= 1 && n <= max;
};

const complete = (d: Draft) =>
  d.name.trim() !== '' &&
  d.bankIds.length > 0 &&
  whole(d.monthlySize, 200) &&
  whole(d.monthlyMinutes, 360);

function RoundFields({ draft, onDraft }: { draft: Draft; onDraft(next: Draft): void }) {
  const { t } = useI18n();
  const banks = useQuery(useCallback(() => fetchBanks(), []));
  const own = banks.state.status === 'ready' ? banks.state.data.banks : [];
  const toggle = (id: string, on: boolean) =>
    onDraft({
      ...draft,
      bankIds: on ? [...draft.bankIds, id] : draft.bankIds.filter((b) => b !== id),
    });
  return (
    <div className="x-form">
      <TextField
        label={t('rounds.name')}
        value={draft.name}
        onChange={(name) => onDraft({ ...draft, name })}
      />
      <span className="x-field-label">{t('xrg1.rounds.banks')}</span>
      {own.map((b) => (
        <Checkbox
          key={b.id}
          label={<bdi>{b.name}</bdi>}
          checked={draft.bankIds.includes(b.id)}
          onChange={(on) => toggle(b.id, on)}
        />
      ))}
      <TextField
        label={t('rounds.monthlySize')}
        type="number"
        value={draft.monthlySize}
        onChange={(monthlySize) => onDraft({ ...draft, monthlySize })}
      />
      <TextField
        label={t('rounds.monthlyMinutes')}
        type="number"
        value={draft.monthlyMinutes}
        onChange={(monthlyMinutes) => onDraft({ ...draft, monthlyMinutes })}
      />
    </div>
  );
}

/** The owner sets up a round over some of their own banks (M45–M46, DEC-53). */
export function RoundForm(props: { open: boolean; onClose(): void; onMade(): void }) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const close = () => {
    setDraft(EMPTY);
    props.onClose();
  };
  const make = useAction(async () => {
    await createRound({
      name: draft.name.trim(),
      bankIds: draft.bankIds,
      weeklySize: WEEKLY_SIZE,
      monthlySize: Number(draft.monthlySize),
      monthlyMinutes: Number(draft.monthlyMinutes),
    });
    props.onMade();
    close();
  });
  const footer = (
    <Button
      variant="primary"
      disabled={!complete(draft) || make.busy}
      onClick={() => void make.run()}
    >
      {t('rounds.create')}
    </Button>
  );
  return (
    <Dialog
      open={props.open}
      onClose={close}
      title={t('xrg1.rounds.new')}
      closeLabel={t('xr.share.close')}
      variant="drawer"
      footer={footer}
    >
      <RoundFields draft={draft} onDraft={setDraft} />
      {make.error && (
        <Callout icon={TriangleExclamationPoint} tone="warning">
          {t(make.error)}
        </Callout>
      )}
    </Dialog>
  );
}
