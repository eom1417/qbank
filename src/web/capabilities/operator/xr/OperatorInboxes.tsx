import type {
  FeedbackItem,
  FeedbackListResponse,
  ResetRequestItem,
} from '../../../../contracts/operator.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import {
  DataTable,
  EmptyState,
  type Column,
} from '../../../design-system/components/xr/core/Data.js';
import { Badge } from '../../../design-system/components/xr/core/Feedback.js';
import { Copy, Inbox, Send } from '../../../design-system/components/xr/core/icons.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { closeFeedback, fetchResets } from '../api.js';
import { useDates } from '../../../platform/i18n/dates.js';
import { useResetLink } from '../use-reset-link.js';
import { openFeedback } from '../view.js';
import { Loaded } from './Loaded.js';

function Failed({ error }: { error: MessageKey | null }) {
  const { t } = useI18n();
  if (!error) return null;
  return (
    <span className="x-field-error" role="alert">
      {t(error)}
    </span>
  );
}

/** An inbox the operator empties one item at a time; empty says so. */
function InboxTable<R>(props: {
  rows: R[];
  caption: string;
  columns: Column<R>[];
  rowKey(row: R): string;
}) {
  const { t } = useI18n();
  if (props.rows.length === 0) return <EmptyState icon={Inbox} title={t('xr.op.empty')} />;
  return (
    <DataTable
      caption={props.caption}
      columns={props.columns}
      rows={props.rows}
      rowKey={props.rowKey}
    />
  );
}

/** The link once asked for: shown in full to copy or send, and why it is new if it is. */
function ResetActions({ item }: { item: ResetRequestItem }) {
  const { t } = useI18n();
  const when = useDates().moment;
  const { made, copied, get, copy, whatsapp } = useResetLink(item);
  // Shown in full only when it is not on the clipboard (no clipboard on plain http, or WhatsApp).
  const shown = made && !copied ? made.link : null;
  const send = () => (whatsapp ? window.open(whatsapp, '_blank', 'noopener') : get.run('whatsapp'));
  return (
    <span className="x-cell-actions">
      {shown && <bdi className="x-hint">{shown}</bdi>}
      {made?.fresh && (
        <span className="x-hint">
          {fill(t('operator.resets.fresh'), { when: when(made.expiresAt) })}
        </span>
      )}
      <Button
        size="compact"
        icon={Copy}
        disabled={get.busy}
        onClick={made ? copy : () => void get.run('copy')}
      >
        {t(copied ? 'operator.resets.copied' : 'operator.resets.copy')}
      </Button>
      <Button size="compact" icon={Send} disabled={get.busy} onClick={() => void send()}>
        {t('operator.resets.whatsapp')}
      </Button>
      <Failed error={get.error} />
    </span>
  );
}

/** «Forgot password» requests waiting for the operator to pass the link on by hand (B4). */
export function ResetsPanel() {
  const { t } = useI18n();
  const when = useDates().moment;
  const { state } = useQuery(fetchResets);
  const columns: Column<ResetRequestItem>[] = [
    {
      key: 'who',
      label: t('xr.op.account'),
      render: (r) => <bdi>{`${r.displayName} · ${r.email}`}</bdi>,
    },
    {
      key: 'what',
      label: t('xr.op.request'),
      render: (r) => (
        <>
          {fill(t('operator.resets.requested'), { when: when(r.requestedAt) })}{' '}
          {r.expired && <Badge tone="warning">{t('operator.resets.expired')}</Badge>}
        </>
      ),
    },
    {
      key: 'act',
      label: <span className="x-sr">{t('xr.op.actions')}</span>,
      render: (r) => <ResetActions item={r} />,
    },
  ];
  return (
    <Loaded state={state}>
      {(data) => (
        <InboxTable
          rows={data.items}
          caption={t('xr.op.resets')}
          columns={columns}
          rowKey={(r) => r.accountId}
        />
      )}
    </Loaded>
  );
}

function HandledButton({ item, onClosed }: { item: FeedbackItem; onClosed(): void }) {
  const { t } = useI18n();
  const close = useAction(async () => {
    await closeFeedback(item.id);
    onClosed();
  });
  return (
    <span className="x-cell-actions">
      <Button size="compact" disabled={close.busy} onClick={() => void close.run()}>
        {t('xr.op.handled')}
      </Button>
      <Failed error={close.error} />
    </span>
  );
}

/** Open notes from the site's users, newest first; each is closed once handled. */
export function FeedbackPanel({ data, reload }: { data: FeedbackListResponse; reload(): void }) {
  const { t } = useI18n();
  const when = useDates().moment;
  const columns: Column<FeedbackItem>[] = [
    {
      key: 'who',
      label: t('xr.op.account'),
      render: (r) => <bdi>{`${r.accountName} · ${r.accountEmail}`}</bdi>,
    },
    {
      key: 'what',
      label: t('xr.op.message'),
      render: (r) => (
        <>
          <p dir="auto">{r.message}</p>
          <span className="x-hint">
            {when(r.createdAt)} ·{' '}
            {fill(t('operator.feedback.where'), { screen: r.screen || '-', version: r.version })}
          </span>
        </>
      ),
    },
    {
      key: 'act',
      label: <span className="x-sr">{t('xr.op.actions')}</span>,
      render: (r) => <HandledButton item={r} onClosed={reload} />,
    },
  ];
  return (
    <InboxTable
      rows={openFeedback(data.items)}
      caption={t('xr.op.tab.feedback')}
      columns={columns}
      rowKey={(r) => r.id}
    />
  );
}
