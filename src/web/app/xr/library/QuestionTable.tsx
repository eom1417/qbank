import { useState } from 'react';
import type { BrowseRow } from '../../../../contracts/browse.js';
import { fetchTags } from '../../../capabilities/library/taxonomy-api.js';
import { PAGE_SIZE, type BrowseFilter } from '../../../capabilities/library/xr/browse-model.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Checkbox } from '../../../design-system/components/xr/core/Choice.js';
import {
  DataTable,
  EmptyState,
  type Column,
} from '../../../design-system/components/xr/core/Data.js';
import { Badge } from '../../../design-system/components/xr/core/Feedback.js';
import {
  ChevronLeft,
  ChevronRight,
  Flag,
  NotebookPen,
  Search,
  Star,
} from '../../../design-system/components/xr/core/icons.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { BrowseFilters } from './BrowseFilters.js';
import { BulkBar } from './BulkBar.js';
import { useBrowse, type Browse, type Preset } from './use-browse.js';
import { Problem } from '../../../capabilities/library/xr/Problem.js';

type T = ReturnType<typeof useI18n>['t'];

function statusBadge(r: BrowseRow, t: T) {
  if (r.status === 'eligible') return <Badge tone="success">{t('xr.qb.ready')}</Badge>;
  if (r.status === 'excluded') return <Badge>{t('xr.qb.excluded')}</Badge>;
  return <Badge tone="warning">{t('xr.qb.held')}</Badge>;
}

function marksOf(r: BrowseRow, t: T) {
  return (
    <span className="x-marks">
      {r.flagged && <Flag className="x-icon x-icon--s" aria-label={t('xr.qb.flag')} />}
      {r.favorite && <Star className="x-icon x-icon--s" aria-label={t('xr.qb.fav')} />}
      {r.noted && <NotebookPen className="x-icon x-icon--s" aria-label={t('xr.qb.note')} />}
    </span>
  );
}

/** Ready questions open for reading; held or excluded ones open in the editor. */
const hrefOf = (r: BrowseRow) =>
  r.status === 'eligible' ? `/questions/${r.id}` : `/questions/${r.id}/edit`;

interface ColumnProps {
  t: T;
  names: ReadonlyMap<string, string>;
  picked: ReadonlyMap<string, BrowseRow>;
  onPick: (r: BrowseRow) => void;
}

function columns({ t, names, picked, onPick }: ColumnProps): Column<BrowseRow>[] {
  const tagNames = (r: BrowseRow) =>
    r.tagIds
      .map((id) => names.get(id) ?? '')
      .filter(Boolean)
      .join(', ') || t('xr.lib.unclassified');
  const book = (r: BrowseRow) => (r.year === null ? r.book : `${r.book} (${r.year})`);
  return [
    {
      key: 'pick',
      label: <span className="x-sr">{t('xr.qb.select')}</span>,
      render: (r) => (
        <Checkbox
          label={<span className="x-sr">{r.number}</span>}
          checked={picked.has(r.id)}
          onChange={() => onPick(r)}
        />
      ),
    },
    {
      key: 'q',
      label: t('xr.qb.question'),
      render: (r) => (
        <a href={hrefOf(r)} dir="auto" className="x-excerpt">
          <bdi>{r.excerpt}</bdi>
        </a>
      ),
    },
    { key: 'printed', label: t('xr.qb.no'), render: (r) => <bdi>{r.number}</bdi> },
    {
      key: 'book',
      label: t('xr.books.book'),
      secondary: true,
      render: (r) => <bdi>{book(r)}</bdi>,
    },
    {
      key: 'tags',
      label: t('xr.lib.classification'),
      secondary: true,
      render: (r) => <bdi>{tagNames(r)}</bdi>,
    },
    { key: 'status', label: t('xr.qb.status'), render: (r) => statusBadge(r, t) },
    { key: 'marks', label: t('xr.qb.marksCol'), render: (r) => marksOf(r, t) },
  ];
}

/** "51–100 of 230" with the previous and next pages: the total is the server's count. */
function Pager({ browse, total }: { browse: Browse; total: number }) {
  const { t } = useI18n();
  const from = browse.page * PAGE_SIZE;
  const to = Math.min(from + PAGE_SIZE, total);
  const last = to >= total;
  if (total <= PAGE_SIZE) return null;
  return (
    <div className="x-actions">
      <span className="x-hint x-tnum">
        {fill(t('xr.qb.range'), { from: from + 1, to, n: total })}
      </span>
      <Button
        size="compact"
        icon={ChevronLeft}
        disabled={browse.page === 0}
        onClick={() => browse.setPage(browse.page - 1)}
      >
        {t('xr.qb.previous')}
      </Button>
      <Button
        size="compact"
        trailingIcon={ChevronRight}
        disabled={last}
        onClick={() => browse.setPage(browse.page + 1)}
      >
        {t('xr.qb.next')}
      </Button>
    </div>
  );
}

function useTagNames() {
  const { state } = useQuery(fetchTags);
  const tags = state.status === 'ready' ? state.data.tags : [];
  return new Map(tags.map((tag) => [tag.id, tag.name]));
}

function Results({
  browse,
  rows,
  total,
}: {
  browse: Browse;
  rows: readonly BrowseRow[];
  total: number;
}) {
  const { t } = useI18n();
  const names = useTagNames();
  const [picked, setPicked] = useState<ReadonlyMap<string, BrowseRow>>(new Map());
  const pick = (r: BrowseRow) =>
    setPicked((now) => {
      const next = new Map(now);
      if (!next.delete(r.id)) next.set(r.id, r);
      return next;
    });
  const done = () => {
    setPicked(new Map());
    browse.reload();
  };
  if (total === 0)
    return <EmptyState icon={Search} title={t('xr.qb.none')} body={t('xr.qb.none.body')} />;
  return (
    <>
      {picked.size > 0 && <BulkBar rows={[...picked.values()]} onDone={done} />}
      <DataTable
        caption={t('xr.qb.title')}
        columns={columns({ t, names, picked, onPick: pick })}
        rows={rows}
        rowKey={(r) => r.id}
        selected={(r) => picked.has(r.id)}
      />
      <Pager browse={browse} total={total} />
    </>
  );
}

/** Search results with selection, bulk actions and pages (S-07); held rows open in the editor. */
export function QuestionTable(props: { initial: BrowseFilter; bankId?: string; preset?: Preset }) {
  const { t } = useI18n();
  const browse = useBrowse(props.initial, props.bankId, props.preset);
  const { state } = browse;
  const found = state.status === 'ready' ? state.data : null;
  return (
    <>
      <BrowseFilters
        filter={browse.filter}
        onFilter={browse.setFilter}
        choices={browse.choices}
        banks={browse.banks}
        fixedBank={Boolean(props.bankId)}
      />
      <p className="x-hint x-tnum" role="status">
        {found ? fill(t('xr.qb.count'), { n: found.total }) : t('common.loading')}
      </p>
      <Problem error={state.status === 'error' ? state.error : null} />
      {found && <Results browse={browse} rows={found.results} total={found.total} />}
    </>
  );
}
