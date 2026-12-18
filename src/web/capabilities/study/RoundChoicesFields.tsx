import { useCallback } from 'react';
import type { RoundChoices } from '../../../contracts/study-rounds.js';
import { Alert, Checkbox, Stack } from '../../design-system/index.js';
import { useQuery } from '../../platform/api/use-query.js';
import { useAction } from '../../platform/forms/use-submit.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { fetchRoundChoices, updateRoundChoices } from './rounds-api.js';

/** The member's own choices in a round (M51): share flagged questions, compare results. */
export function RoundChoicesFields({ roundId, changed }: { roundId: string; changed(): void }) {
  const { t } = useI18n();
  const { state, reload } = useQuery(useCallback(() => fetchRoundChoices(roundId), [roundId]));
  const save = useAction(async (choice: Partial<RoundChoices>) => {
    await updateRoundChoices(roundId, choice);
    reload();
    changed();
  });
  if (state.status !== 'ready') return null;
  return (
    <Stack>
      <Checkbox
        label={t('rounds.choices.shareFlags')}
        checked={state.data.shareFlags}
        disabled={save.busy}
        onChange={(e) => void save.run({ shareFlags: e.currentTarget.checked })}
      />
      <Checkbox
        label={t('rounds.choices.compare')}
        checked={state.data.compare}
        disabled={save.busy}
        onChange={(e) => void save.run({ compare: e.currentTarget.checked })}
      />
      {save.error && <Alert tone="error">{t(save.error)}</Alert>}
    </Stack>
  );
}
