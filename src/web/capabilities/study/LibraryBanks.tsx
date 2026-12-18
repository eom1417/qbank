import { useCallback, useState } from 'react';
import { MutedText, SelectField, Stack } from '../../design-system/index.js';
import { useQuery } from '../../platform/api/use-query.js';
import { fill } from '../../platform/i18n/fill.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { fetchBanks } from '../library/api.js';
import { fetchInvites } from './api.js';
import { BankChecks } from './BankChecks.js';

interface Props {
  bankIds: readonly string[];
  onToggle(id: string): void;
  /** A new library: the banks chosen in the last one no longer apply. */
  onLibrary(): void;
}

/**
 * The library to study from (M43): the account's own, or one an owner invited it to and it
 * accepted; then that library's banks. The choice shows only when there is another library.
 */
export function LibraryBanks({ bankIds, onToggle, onLibrary }: Props) {
  const { t } = useI18n();
  const [library, setLibrary] = useState('');
  const own = useQuery(useCallback(() => fetchBanks(), [])).state;
  const invites = useQuery(useCallback(() => fetchInvites(), [])).state;
  const shared =
    invites.status === 'ready' ? invites.data.received.filter((i) => i.status === 'active') : [];
  const ownBanks = own.status === 'ready' ? own.data.banks : [];
  const banks =
    library === '' ? ownBanks : (shared.find((invite) => invite.id === library)?.banks ?? []);
  const libraries = [
    { value: '', label: t('study.library.own') },
    ...shared.map((i) => ({
      value: i.id,
      label: fill(t('study.library.of'), { name: i.ownerName }),
    })),
  ];
  return (
    <Stack>
      {shared.length > 0 && (
        <SelectField
          label={t('study.library')}
          value={library}
          options={libraries}
          onChange={(event) => {
            setLibrary(event.target.value);
            onLibrary();
          }}
        />
      )}
      <MutedText>{t('study.setup.banks')}</MutedText>
      <BankChecks banks={banks} chosen={bankIds} onToggle={onToggle} />
    </Stack>
  );
}
