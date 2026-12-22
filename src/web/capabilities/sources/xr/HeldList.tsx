import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Checkbox } from '../../../design-system/components/xr/core/Choice.js';
import { Chips } from '../../../design-system/components/xr/core/Chips.js';
import {
  DataTable,
  EmptyState,
  type Column,
} from '../../../design-system/components/xr/core/Data.js';
import { Badge, ProgressUnknown } from '../../../design-system/components/xr/core/Feedback.js';
import { ClipboardCheck } from '../../../design-system/components/xr/core/icons.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { decide } from '../../review/api.js';
import { CATEGORIES, categoriesOf, type Category } from './reasons.js';
import { approveSafeOf, type HeldItem, type useHeld } from './use-held.js';

type T = (key: MessageKey) => string;

function columns(t: T, picked: string[], onPick: (id: string) => void): Column<HeldItem>[] {
  const reasons = (h: HeldItem) => (
    <span className="x-chiplist">
      {categoriesOf(h.reasons).map((c) => (
        <Badge key={c} tone="warning">
          {t(`xr.imp.reason.${c}`)}
        </Badge>
      ))}
    </span>
  );
  const no = (h: HeldItem) => fill(t('xr.imp.held.no'), { n: h.number, page: h.page });
  return [
    {
      key: 'pick',
      label: <span className="x-sr">{t('xr.imp.held.select')}</span>,
      render: (h) => (
        <Checkbox
          label={<span className="x-sr">{no(h)}</span>}
          checked={picked.includes(h.id)}
          onChange={() => onPick(h.id)}
        />
      ),
    },
    {
      key: 'no',
      label: t('xr.imp.held.col.no'),
      render: (h) => (
        <a href={`/questions/${h.id}/edit`}>
          <bdi>{no(h)}</bdi>
        </a>
      ),
    },
    {
      key: 'book',
      label: t('xr.imp.held.col.book'),
      secondary: true,
      render: (h) => <bdi>{h.book}</bdi>,
    },
    { key: 'why', label: t('xr.imp.held.col.reasons'), render: reasons },
    {
      key: 'v',
      label: t('xr.imp.held.col.version'),
      numeric: true,
      secondary: true,
      render: (h) => h.version,
    },
  ];
}

/** Approve the safe ones, defer or exclude the selected questions; the server decides on each. */
function BulkBar({ items, onDone }: { items: HeldItem[]; onDone(text: string): void }) {
  const { t } = useI18n();
  const ids = items.map((h) => h.id);
  const approve = useAction(async () => {
    const { approved, kept } = await approveSafeOf(items);
    onDone(fill(t('xr.imp.held.approved'), { n: approved, kept }));
  });
  const apply = useAction(async (decision: 'defer' | 'exclude', key: MessageKey) => {
    for (const id of ids) await decide(id, decision);
    onDone(fill(t(key), { n: ids.length }));
  });
  const busy = apply.busy || approve.busy;
  const error = apply.error ?? approve.error;
  return (
    <div className="x-bulk" role="region" aria-label={t('xr.imp.held.selected')}>
      <strong className="x-tnum">{fill(t('xr.imp.held.count'), { n: ids.length })}</strong>
      <Button size="compact" disabled={busy} onClick={() => void approve.run()}>
        {t('xr.imp.held.approve')}
      </Button>
      <Button
        size="compact"
        disabled={busy}
        onClick={() => void apply.run('defer', 'xr.imp.held.deferred')}
      >
        {t('xr.imp.held.defer')}
      </Button>
      <Button
        size="compact"
        variant="danger"
        disabled={busy}
        onClick={() => void apply.run('exclude', 'xr.imp.held.excluded')}
      >
        {t('xr.imp.held.exclude')}
      </Button>
      {error && <span className="x-hint">{t(error)}</span>}
    </div>
  );
}

function NothingHeld() {
  const { t } = useI18n();
  const navigate = useNavigate();
  return (
    <EmptyState
      icon={ClipboardCheck}
      title={t('xr.imp.held.none')}
      body={t('xr.imp.held.none.body')}
      action={<Button onClick={() => void navigate('/imports')}>{t('xr.imp.back')}</Button>}
    />
  );
}

/** Held questions, filtered by kind of reason, with bulk approve, defer and exclude. */
function HeldTable({ all, reload }: { all: HeldItem[]; reload(): void }) {
  const { t } = useI18n();
  const [reasons, setReasons] = useState<Category[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const shown = all.filter((h) => reasons.every((r) => categoriesOf(h.reasons).includes(r)));
  const options = CATEGORIES.map((c) => ({
    value: c,
    label: t(`xr.imp.reason.${c}`),
    count: all.filter((h) => categoriesOf(h.reasons).includes(c)).length,
  })).filter((o) => o.count > 0);
  const pick = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const done = (text: string) => {
    setPicked([]);
    setNotice(text);
    reload();
  };
  return (
    <>
      <Chips
        label={t('xr.imp.held.col.reasons')}
        options={options}
        selected={reasons}
        onChange={setReasons}
      />
      {notice && (
        <p className="x-hint" role="status">
          {notice}
        </p>
      )}
      {picked.length > 0 && (
        <BulkBar items={all.filter((h) => picked.includes(h.id))} onDone={done} />
      )}
      <DataTable
        caption={t('xr.imp.held.table')}
        columns={columns(t, picked, pick)}
        rows={shown}
        rowKey={(h) => h.id}
        selected={(h) => picked.includes(h.id)}
      />
    </>
  );
}

/** The held questions; the deferred ones too when asked for. */
export function HeldList({ held }: { held: ReturnType<typeof useHeld> }) {
  const { t } = useI18n();
  const [withDeferred, setWithDeferred] = useState(false);
  if (held.error) return <EmptyState icon={ClipboardCheck} title={t(held.error)} />;
  if (held.held === null) return <ProgressUnknown label={t('xr.imp.loading')} />;
  if (held.held.length + held.deferred.length === 0) return <NothingHeld />;
  const all = [...held.held, ...(withDeferred ? held.deferred : [])];
  return (
    <>
      {held.deferred.length > 0 && (
        <Checkbox
          label={fill(t('xr.imp.held.showDeferred'), { n: held.deferred.length })}
          checked={withDeferred}
          onChange={() => setWithDeferred((v) => !v)}
        />
      )}
      {all.length > 0 && <HeldTable all={all} reload={held.reload} />}
    </>
  );
}
