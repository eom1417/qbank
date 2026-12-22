import type { BankResponse } from '../../../../contracts/library.js';
import {
  DataTable,
  EmptyState,
  type Column,
} from '../../../design-system/components/xr/core/Data.js';
import { Badge } from '../../../design-system/components/xr/core/Feedback.js';
import { Library, Users } from '../../../design-system/components/xr/core/icons.js';
import { useDates } from '../../../platform/i18n/dates.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { NO_COUNTS, type BankCounts } from './library-data.js';
import { useSharedBanks, useSharedCounts, type SharedBank } from './SharedBanks.js';

export type Sort = 'name' | 'size';
type T = ReturnType<typeof useI18n>['t'];

/** A bank of the library as the table lists it: the account's own, or shared with it (M43). */
interface Listed {
  id: string;
  name: string;
  href: string;
  archived: boolean;
  shared: boolean;
}

const ownBank = (b: BankResponse): Listed => ({
  id: b.id,
  name: b.name,
  href: `/library/${b.id}`,
  archived: b.archived,
  shared: false,
});

const sharedBank = (b: SharedBank): Listed => ({
  id: b.id,
  name: b.name,
  href: `/library/shared/${b.id}`,
  archived: false,
  shared: true,
});

function BankName({ bank }: { bank: Listed }) {
  const { t } = useI18n();
  return (
    <span className="x-cell-title">
      <a href={bank.href}>
        <bdi>{bank.name}</bdi>
      </a>
      {bank.shared && (
        <Badge tone="accent" icon={Users}>
          {t('xr.g3.shared')}
        </Badge>
      )}
      {bank.archived && <Badge>{t('xr.lib.archived')}</Badge>}
    </span>
  );
}

function bankColumns(
  t: T,
  countsOf: (b: Listed) => BankCounts,
  studied: (b: Listed) => string,
): Column<Listed>[] {
  const questions = (b: Listed) => {
    const c = countsOf(b);
    return c.held ? fill(t('xr.lib.readyHeld'), { ready: c.ready, held: c.held }) : String(c.ready);
  };
  return [
    { key: 'name', label: t('xr.lib.bank'), render: (b) => <BankName bank={b} /> },
    {
      key: 'books',
      label: t('xr.lib.books'),
      numeric: true,
      secondary: true,
      render: (b) => countsOf(b).books,
    },
    { key: 'q', label: t('xr.lib.questions'), numeric: true, render: questions },
    { key: 'last', label: t('xr.lib.lastStudied'), secondary: true, render: studied },
  ];
}

/** Every bank in one table (S-05): the account's own and those shared with it, read-only. */
export function BankList(props: {
  banks: readonly BankResponse[] | null;
  counts: ReadonlyMap<string, BankCounts>;
  studied: ReadonlyMap<string, string>;
  sort: Sort;
}) {
  const { t } = useI18n();
  const { day } = useDates();
  const { banks: shared, loading } = useSharedBanks();
  const sharedCounts = useSharedCounts(shared);
  if (props.banks === null || loading) return null;
  const countsOf = (b: Listed) => (b.shared ? sharedCounts : props.counts).get(b.id) ?? NO_COUNTS;
  const studied = (b: Listed) => {
    const at = props.studied.get(b.id);
    return at ? day(at) : t('xr.lib.notYet');
  };
  const bySize = (a: Listed, b: Listed) => countsOf(b).ready - countsOf(a).ready;
  const byName = (a: Listed, b: Listed) => a.name.localeCompare(b.name);
  const rows = [...props.banks.map(ownBank), ...shared.map(sharedBank)].sort(
    props.sort === 'name' ? byName : bySize,
  );
  if (rows.length === 0)
    return <EmptyState icon={Library} title={t('xr.lib.empty')} body={t('xr.lib.empty.body')} />;
  return (
    <DataTable
      caption={t('xr.lib.banks')}
      columns={bankColumns(t, countsOf, studied)}
      rows={rows}
      rowKey={(b) => b.id}
    />
  );
}
