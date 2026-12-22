import { useState } from 'react';
import type { SessionHistoryResponse } from '../../../../contracts/analytics.js';
import { DataTable, type Column } from '../../../design-system/components/xr/core/Data.js';
import { Segmented } from '../../../design-system/components/xr/core/Segmented.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { usePercent } from '../../../platform/i18n/percent.js';
import { useXrFormat } from '../../../capabilities/study/xr/format.js';
import { sessionTitle } from '../../../capabilities/study/xr/session-title.js';

type Past = SessionHistoryResponse['sessions'][number];
type Mode = 'all' | 'tutor' | 'exam';
type T = ReturnType<typeof useI18n>['t'];
type Percent = ReturnType<typeof usePercent>;
type Fmt = ReturnType<typeof useXrFormat>;

function historyColumns(t: T, f: Fmt, percent: Percent): Column<Past>[] {
  return [
    { key: 'date', label: t('xr.hub.col.date'), render: (s) => f.date(s.createdAt) },
    {
      key: 'title',
      label: t('xr.hub.col.session'),
      render: (s) => (
        <a href={`/study/sessions/${s.id}/summary`}>
          <bdi>{sessionTitle(t, s)}</bdi>
        </a>
      ),
    },
    {
      key: 'mode',
      label: t('xr.hub.col.mode'),
      secondary: true,
      render: (s) => t(s.mode === 'tutor' ? 'xr.hub.mode.tutor' : 'xr.hub.mode.exam'),
    },
    {
      key: 'n',
      label: t('xr.hub.col.questions'),
      numeric: true,
      secondary: true,
      render: (s) => s.score.whole,
    },
    {
      key: 'score',
      label: t('xr.hub.col.score'),
      numeric: true,
      render: (s) => percent(s.score.percent),
    },
    {
      key: 'acc',
      label: t('xr.hub.col.accuracy'),
      numeric: true,
      render: (s) => percent(s.accuracy.percent),
    },
  ];
}

/** Finished sessions, newest first (the server's order), by mode; each opens its results. */
export function HistoryTable({ sessions }: { sessions: readonly Past[] }) {
  const { t } = useI18n();
  const f = useXrFormat();
  const percent = usePercent();
  const [mode, setMode] = useState<Mode>('all');
  const shown = sessions.filter((s) => mode === 'all' || s.mode === mode);
  const modes = [
    { value: 'all' as const, label: t('xr.hub.mode.all') },
    { value: 'tutor' as const, label: t('xr.hub.mode.tutor') },
    { value: 'exam' as const, label: t('xr.hub.mode.exam') },
  ];
  return (
    <>
      <div className="x-toolbar x-toolbar--plain">
        <Segmented
          label={t('xr.hub.col.mode')}
          size="compact"
          value={mode}
          segments={modes}
          onChange={(next) => setMode(next)}
        />
      </div>
      <DataTable
        caption={t('xr.hub.history.caption')}
        columns={historyColumns(t, f, percent)}
        rows={shown}
        rowKey={(s) => s.id}
      />
    </>
  );
}
