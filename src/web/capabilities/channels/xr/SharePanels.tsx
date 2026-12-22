import { useCallback, type ReactNode } from 'react';
import type { ShareEventsResponse, ShareView } from '../../../../contracts/sharing.js';
import { DataTable, type Column } from '../../../design-system/components/xr/core/Data.js';
import type { QueryState } from '../../../platform/api/use-query.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useDates } from '../../../platform/i18n/dates.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { Problem } from '../../library/xr/Problem.js';
import { fetchShareEvents } from '../api.js';
import { newestFirst } from '../results-order.js';
import { PolicyCallout } from './PolicyCallout.js';

type ShareEvent = ShareEventsResponse['events'][number];

/** Loading, the server's refusal, or the panel drawn from its answer. */
export function Loaded<T>(props: { state: QueryState<T>; children(data: T): ReactNode }) {
  const { state } = props;
  if (state.status === 'loading') return <div aria-busy="true" />;
  if (state.status === 'error') return <Problem error={state.error} />;
  return props.children(state.data);
}

/** A moment in the reader's language, machine-readable too. */
export function useWhen() {
  const { moment } = useDates();
  return (iso: string) => <time dateTime={iso}>{moment(iso)}</time>;
}

/** The share's whole policy as the plain sentences its receivers read (DEC-39). */
export function ShareRules({ share }: { share: ShareView }) {
  const { t } = useI18n();
  const presenter = share.policy.presenter;
  return (
    <PolicyCallout kind={share.kind} policy={share.policy} label={t('sharing.card.label')}>
      {share.kind === 'agent' && presenter && (
        <p>{fill(t('sharing.card.presenter'), { name: presenter })}</p>
      )}
    </PolicyCallout>
  );
}

function RecordTable({ events }: { events: readonly ShareEvent[] }) {
  const { t } = useI18n();
  const when = useWhen();
  if (events.length === 0) return <p className="x-hint">{t('sharing.timeline.empty')}</p>;
  const columns: Column<ShareEvent>[] = [
    { key: 'what', label: t('xr.channels.event'), render: (e) => t(`sharing.event.${e.type}`) },
    { key: 'when', label: t('sharing.results.when'), render: (e) => when(e.at) },
    { key: 'v', label: t('sharing.timeline.version'), numeric: true, render: (e) => e.version },
  ];
  return (
    <DataTable
      caption={t('sharing.view.timeline')}
      columns={columns}
      rows={newestFirst(events)}
      rowKey={(e) => `${e.at}-${e.type}-${e.version}`}
    />
  );
}

/** "What happened": the share's append-only record, newest first (DEC-39). */
export function ShareRecord({ id }: { id: string }) {
  const { state } = useQuery(useCallback(() => fetchShareEvents(id), [id]));
  return <Loaded state={state}>{(data) => <RecordTable events={data.events} />}</Loaded>;
}
