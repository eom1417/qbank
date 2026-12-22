import { useCallback } from 'react';
import type { ChannelStats } from '../../../../contracts/channels.js';
import type { ShareResultsResponse } from '../../../../contracts/sharing.js';
import {
  DataTable,
  Stat,
  Stats,
  type Column,
} from '../../../design-system/components/xr/core/Data.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { usePercent } from '../../../platform/i18n/percent.js';
import { fetchShareResults, fetchShareStats } from '../api.js';
import { attemptView, mostMissedFirst } from '../results-order.js';
import { Loaded, useWhen } from './SharePanels.js';

type Attempt = ShareResultsResponse['attempts'][number];
type Missed = ShareResultsResponse['questions'][number];
type Sent = ChannelStats['questions'][number];
type Batch = ChannelStats['recent'][number];

function useAttemptColumns(): Column<Attempt>[] {
  const { t } = useI18n();
  const when = useWhen();
  const percent = usePercent();
  const who = (a: Attempt) => (
    <bdi>
      {a.name ?? t('sharing.results.anonymous')}
      {a.personId && ` · ${a.personId}`}
    </bdi>
  );
  const passed = (a: Attempt) =>
    a.passed === null ? '—' : t(a.passed ? 'sharing.results.yes' : 'sharing.results.no');
  return [
    { key: 'who', label: t('sharing.results.name'), render: who },
    {
      key: 'score',
      label: t('sharing.results.score'),
      numeric: true,
      render: (a) => attemptView(a).score ?? t('sharing.results.inProgress'),
    },
    {
      key: 'percent',
      label: t('sharing.results.percent'),
      numeric: true,
      render: (a) => percent(attemptView(a).percent),
    },
    { key: 'passed', label: t('sharing.results.passed'), secondary: true, render: passed },
    { key: 'when', label: t('sharing.results.when'), render: (a) => when(attemptView(a).at) },
  ];
}

function MostMissed({ questions }: { questions: readonly Missed[] }) {
  const { t } = useI18n();
  const columns: Column<Missed>[] = [
    { key: 'stem', label: t('xr.channels.question'), render: (q) => <bdi>{q.stem}</bdi> },
    { key: 'asked', label: t('sharing.results.asked'), numeric: true, render: (q) => q.asked },
    { key: 'right', label: t('sharing.results.correct'), numeric: true, render: (q) => q.correct },
  ];
  return (
    <PageSection title={t('sharing.results.questions')}>
      <DataTable
        caption={t('sharing.results.questions')}
        columns={columns}
        rows={mostMissedFirst(questions)}
        rowKey={(q) => q.questionId}
      />
    </PageSection>
  );
}

function Results({ data }: { data: ShareResultsResponse }) {
  const { t } = useI18n();
  const columns = useAttemptColumns();
  const percent = usePercent();
  const { summary } = data;
  if (data.attempts.length === 0) return <p className="x-hint">{t('sharing.results.empty')}</p>;
  return (
    <>
      <Stats label={t('sharing.view.results')}>
        <Stat label={t('sharing.results.started')} value={summary.started} />
        <Stat label={t('sharing.results.submitted')} value={summary.submitted} />
        <Stat label={t('sharing.results.average')} value={percent(summary.averagePercent)} />
        {summary.passed !== null && (
          <Stat label={t('sharing.results.passed')} value={summary.passed} />
        )}
      </Stats>
      <DataTable
        caption={t('sharing.view.results')}
        columns={columns}
        rows={data.attempts}
        rowKey={(a) => a.id}
      />
      <MostMissed questions={data.questions} />
    </>
  );
}

/** An exam or practice share's results: the summary, each attempt, the most missed questions. */
export function ShareResults({ id }: { id: string }) {
  const { state } = useQuery(useCallback(() => fetchShareResults(id), [id]));
  return <Loaded state={state}>{(data) => <Results data={data} />}</Loaded>;
}

function SentQuestions({ questions }: { questions: readonly Sent[] }) {
  const { t } = useI18n();
  if (questions.length === 0) return null;
  const columns: Column<Sent>[] = [
    { key: 'stem', label: t('xr.channels.question'), render: (q) => <bdi>{q.stem}</bdi> },
    { key: 'sent', label: t('xr.channels.sent'), numeric: true, render: (q) => q.sent },
    {
      key: 'right',
      label: t('channels.stats.correct'),
      numeric: true,
      render: (q) => `${q.correct}/${q.answers}`,
    },
  ];
  const title = t('channels.stats.questions');
  return (
    <PageSection title={title}>
      <DataTable caption={title} columns={columns} rows={questions} rowKey={(q) => q.questionId} />
    </PageSection>
  );
}

function RecentBatches({ recent }: { recent: readonly Batch[] }) {
  const { t } = useI18n();
  const when = useWhen();
  if (recent.length === 0) return null;
  const columns: Column<Batch>[] = [
    { key: 'when', label: t('sharing.results.when'), render: (b) => when(b.at) },
    { key: 'n', label: t('xr.channels.questions'), numeric: true, render: (b) => b.questions },
  ];
  const title = t('channels.stats.recent');
  return (
    <PageSection title={title}>
      <DataTable caption={title} columns={columns} rows={recent} rowKey={(b) => b.batchId} />
    </PageSection>
  );
}

function Numbers({ s }: { s: ChannelStats }) {
  const { t } = useI18n();
  return (
    <>
      <Stats label={t('sharing.view.stats')}>
        <Stat label={t('channels.stats.cycle')} value={s.cycle} />
        <Stat label={t('channels.stats.progress')} value={`${s.sentThisCycle}/${s.ready}`} />
        <Stat label={t('channels.stats.sent')} value={s.sentTotal} />
        <Stat label={t('channels.stats.batches')} value={s.batches} />
        <Stat label={t('channels.stats.answers')} value={s.answers} />
        <Stat label={t('channels.stats.correct')} value={s.correct} />
      </Stats>
      <SentQuestions questions={s.questions} />
      <RecentBatches recent={s.recent} />
    </>
  );
}

/** An agent share's own numbers (DEC-36): what it sent and how its recipients answered. */
export function AgentNumbers({ id }: { id: string }) {
  const { state } = useQuery(useCallback(() => fetchShareStats(id), [id]));
  return <Loaded state={state}>{(data) => <Numbers s={data} />}</Loaded>;
}
