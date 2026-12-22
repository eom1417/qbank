import { useCallback } from 'react';
import { useNavigate, useParams } from 'react-router';
import type { SessionResponse, SummaryResponse } from '../../../../contracts/study.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { DataTable, Stat, Stats } from '../../../design-system/components/xr/core/Data.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import {
  CircleX,
  Flag,
  House,
  Hourglass,
  RotateCcw,
} from '../../../design-system/components/xr/core/icons.js';
import { PageHeader, PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { SystemBars } from '../../analytics/xr/SystemBars.js';
import { fetchSession, fetchSummary, retryWrong } from '../api.js';
import { useXrFormat } from './format.js';
import { MixComposition } from './MixComposition.js';
import { useQuestionColumns } from './ResultsTable.js';
import { Problem } from '../../library/xr/Problem.js';
import { Missing, Waiting } from './ScreenState.js';
import { reviewPath, sessionPath, sessionTitle } from './session-title.js';

interface Loaded {
  session: SessionResponse;
  summary: SummaryResponse;
}

/** Score over every question and accuracy over the answered ones, each with its formula (DEC-08). */
function Figures({ summary: s }: { summary: SummaryResponse }) {
  const { t } = useI18n();
  const f = useXrFormat();
  const minutes = Math.max(1, Math.round(s.seconds / 60));
  const perQuestion = Math.round(s.seconds / Math.max(1, s.total));
  return (
    <Stats label={t('xr.results.figures')}>
      <Stat
        label={t('xr.results.score')}
        value={f.percent(s.correct, s.total)}
        detail={fill(t('xr.results.score.detail'), { correct: s.correct, total: s.total })}
      />
      <Stat
        label={t('xr.results.accuracy')}
        value={f.percent(s.correct, s.answered)}
        detail={fill(t('xr.results.accuracy.detail'), { correct: s.correct, answered: s.answered })}
      />
      <Stat
        label={t('xr.results.counts')}
        value={`${s.correct} · ${s.wrong} · ${s.skipped}`}
        detail={fill(t('xr.results.withdrawn'), { n: s.items.filter((i) => i.voided).length })}
      />
      <Stat
        label={t('xr.results.time')}
        value={fill(t('xr.results.minutes'), { n: minutes })}
        detail={fill(t('xr.results.time.detail'), { n: perQuestion })}
      />
    </Stats>
  );
}

/** Review the incorrect or flagged ones in the workspace, retry the incorrect, or go home. */
function NextSteps({ session, summary }: Loaded) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const wrong = summary.wrong;
  const flagged = summary.items.filter((i) => i.flagged).length;
  const review = (filter: string) => void navigate(`${reviewPath(session.id)}?filter=${filter}`);
  const retry = useAction(async () => {
    const next = await retryWrong(session.id);
    void navigate(sessionPath(next.mode, next.id));
  });
  return (
    <>
      <div className="x-actions">
        <Button
          variant="primary"
          icon={CircleX}
          disabled={wrong === 0}
          onClick={() => review('incorrect')}
        >
          {fill(t('xr.results.review.incorrect'), { n: wrong })}
        </Button>
        <Button icon={Flag} disabled={flagged === 0} onClick={() => review('flagged')}>
          {fill(t('xr.results.review.flagged'), { n: flagged })}
        </Button>
        <Button
          icon={RotateCcw}
          disabled={wrong === 0 || retry.busy}
          onClick={() => void retry.run()}
        >
          {t('xr.results.retry')}
        </Button>
        <Button variant="quiet" icon={House} onClick={() => void navigate('/')}>
          {t('xr.results.home')}
        </Button>
      </div>
      <Problem error={retry.error} />
    </>
  );
}

function ResultsPage({ session, summary }: Loaded) {
  const { t } = useI18n();
  const f = useXrFormat();
  const columns = useQuestionColumns(session);
  const title = sessionTitle(t, session);
  return (
    <>
      <PageHeader
        title={t('xr.results.title')}
        description={`${title} · ${f.date(session.createdAt)}`}
      />
      {session.endedBy === 'time' && (
        <Callout icon={Hourglass}>{t('exam.result.endedByTime')}</Callout>
      )}
      <Figures summary={summary} />
      <MixComposition session={session} />
      <NextSteps session={session} summary={summary} />
      <PageSection title={t('xr.results.breakdown')}>
        <SystemBars insights={summary} empty={t('xr.results.breakdown.empty')} />
      </PageSection>
      <PageSection title={t('xr.results.every')}>
        <DataTable
          caption={t('xr.results.every.caption')}
          columns={columns}
          rows={summary.items}
          rowKey={(row) => String(row.position)}
        />
      </PageSection>
    </>
  );
}

const loadResults = async (id: string): Promise<Loaded> => {
  const [session, summary] = await Promise.all([fetchSession(id), fetchSummary(id)]);
  return { session, summary };
};

/**
 * Results (S-14): score and accuracy with their formulas, then every question. Only a finished
 * session has results; what each row may show (an exam's key only once submitted) is the server's.
 */
export function Results() {
  const id = useParams()['id'] ?? '';
  const { state } = useQuery(useCallback(() => loadResults(id), [id]));
  if (state.status === 'loading') return <Waiting />;
  if (state.status === 'error') return <Missing error={state.error} />;
  if (state.data.session.status !== 'finished') return <Missing />;
  return <ResultsPage {...state.data} />;
}
