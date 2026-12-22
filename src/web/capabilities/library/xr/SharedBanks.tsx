import { useCallback } from 'react';
import { DataTable, type Column } from '../../../design-system/components/xr/core/Data.js';
import { Badge } from '../../../design-system/components/xr/core/Feedback.js';
import { Users } from '../../../design-system/components/xr/core/icons.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { fetchFacets, fetchInvites } from '../../study/api.js';

/** A bank shared with the learner by an accepted, active invitation (M43). */
export interface SharedBank {
  id: string;
  name: string;
  ownerName: string;
}

/** The banks the account's accepted, active invitations open to it, each once. */
export function useSharedBanks() {
  const { state } = useQuery(fetchInvites);
  if (state.status !== 'ready') return { banks: [], loading: state.status === 'loading' };
  const all: SharedBank[] = state.data.received
    .filter((invite) => invite.status === 'active')
    .flatMap((invite) => invite.banks.map((b) => ({ ...b, ownerName: invite.ownerName })));
  const banks = all.filter((bank, i) => all.findIndex((b) => b.id === bank.id) === i);
  return { banks, loading: false };
}

/** Books and ready questions the learner may study in each shared bank: the server's counts. */
function useSharedCounts(bankIds: readonly string[]) {
  const key = bankIds.join(',');
  const load = useCallback(async () => {
    const ids = key ? key.split(',') : [];
    const all = await Promise.all(
      ids.map(async (id) => {
        const facets = await fetchFacets({ bankIds: [id] });
        const ready = facets.editionYears.reduce((n, y) => n + y.questions, 0);
        return [id, { books: facets.books.length, ready }] as const;
      }),
    );
    return new Map(all);
  }, [key]);
  const { state } = useQuery(load);
  return state.status === 'ready'
    ? state.data
    : new Map<string, { books: number; ready: number }>();
}

/**
 * Libraries shared with the learner (S-05, M43): read-only, within what each invitation opens;
 * a row opens the shared bank. Nothing when nothing is shared.
 */
export function SharedBanks() {
  const { t } = useI18n();
  const { banks } = useSharedBanks();
  const counts = useSharedCounts(banks.map((b) => b.id));
  if (banks.length === 0) return null;
  const columns: Column<SharedBank>[] = [
    {
      key: 'name',
      label: t('xr.lib.bank'),
      render: (b) => (
        <span className="x-cell-title">
          <a href={`/library/shared/${b.id}`}>
            <bdi>{b.name}</bdi>
          </a>
          <Badge tone="accent" icon={Users}>
            {t('xr.g3.shared')}
          </Badge>
        </span>
      ),
    },
    {
      key: 'books',
      label: t('xr.lib.books'),
      numeric: true,
      secondary: true,
      render: (b) => counts.get(b.id)?.books ?? '',
    },
    {
      key: 'q',
      label: t('xr.lib.questions'),
      numeric: true,
      render: (b) => counts.get(b.id)?.ready ?? '',
    },
  ];
  return (
    <DataTable caption={t('xr.g3.shared')} columns={columns} rows={banks} rowKey={(b) => b.id} />
  );
}
