import { useCallback } from 'react';
import type { AttemptsResponse } from '../../../../contracts/study-attempts.js';
import { fetchAttempts, fetchMastery } from '../../../capabilities/library/browse-api.js';
import { sessionTitle } from '../../../capabilities/study/xr/session-title.js';
import { DataTable, type Column } from '../../../design-system/components/xr/core/Data.js';
import { PageSection, Row, Rows } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useDates } from '../../../platform/i18n/dates.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';

type Attempt = AttemptsResponse['attempts'][number];

function useColumns(): Column<Attempt>[] {
  const { t } = useI18n();
  const { day } = useDates();
  return [
    { key: 'at', label: t('xr.q.att.date'), render: (a) => day(a.at) },
    {
      key: 'session',
      label: t('xr.q.att.session'),
      secondary: true,
      render: (a) => (
        <a href={`/study/sessions/${a.sessionId}/summary`}>
          <bdi>{sessionTitle(t, a)}</bdi>
        </a>
      ),
    },
    { key: 'outcome', label: t('xr.q.att.outcome'), render: (a) => t(`xr.q.att.${a.outcome}`) },
  ];
}

/** The learner's level on the question and when it is due again (M11). */
function Mastery({ id }: { id: string }) {
  const { t } = useI18n();
  const { day } = useDates();
  const { state } = useQuery(useCallback(() => fetchMastery(id), [id]));
  if (state.status !== 'ready' || state.data.attempts === 0) return null;
  const { level, dueAt } = state.data;
  return (
    <Rows label={t('xr.q.level')}>
      <Row title={t('xr.q.level')} aside={t(`xr.q.level.${level}`)} />
      {dueAt && <Row title={t('xr.q.dueOn')} aside={day(dueAt)} />}
    </Rows>
  );
}

/** The learner's own attempts at the question, newest first, then what they add up to. */
export function Attempts({ id }: { id: string }) {
  const { t } = useI18n();
  const columns = useColumns();
  const { state } = useQuery(useCallback(() => fetchAttempts(id), [id]));
  if (state.status !== 'ready') return null;
  const { total, attempts } = state.data;
  const title = fill(t('xr.q.attempts'), { n: total });
  return (
    <PageSection title={title}>
      <DataTable
        caption={title}
        columns={columns}
        rows={attempts}
        rowKey={(a) => `${a.sessionId}-${a.position}`}
      />
      <Mastery id={id} />
    </PageSection>
  );
}
