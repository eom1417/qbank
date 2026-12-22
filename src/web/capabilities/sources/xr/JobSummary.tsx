import { useNavigate } from 'react-router';
import type { ImportResponse } from '../../../../contracts/sources.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Stat, Stats } from '../../../design-system/components/xr/core/Data.js';
import { ClipboardCheck, Play } from '../../../design-system/components/xr/core/icons.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { jobCounts, jobStatus } from './job-view.js';
import { categoryOf, type Category } from './reasons.js';

type T = (key: MessageKey) => string;

/** The held questions' kinds with their counts, from the saved questions (M50). */
function reasonLine(job: ImportResponse, t: T) {
  const counts = new Map<Category, number>();
  for (const { reason, count } of job.outcome?.heldReasons ?? []) {
    const c = categoryOf(reason);
    counts.set(c, (counts.get(c) ?? 0) + count);
  }
  return [...counts].map(([c, n]) => `${t(`xr.imp.reason.${c}`)} ${n}`).join(' · ');
}

/** What the file holds now, counted from its saved questions, never from an AI step's report. */
export function JobSummary({ job }: { job: ImportResponse }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { found, ready, held } = jobCounts(job);
  const outcome = job.outcome;
  const title =
    jobStatus(job) === 'partial'
      ? fill(t('xr.imp.sum.partial'), { ready, found, held })
      : t('xr.imp.sum.done');
  const detail = fill(t('xr.imp.sum.ai'), {
    ai: outcome?.aiChanged ?? 0,
    excluded: outcome?.excluded ?? 0,
  });
  return (
    <PageSection title={title}>
      <Stats label={t('xr.imp.sum')}>
        <Stat label={t('xr.imp.sum.found')} value={found} />
        <Stat label={t('xr.imp.sum.ready')} value={ready} />
        <Stat label={t('xr.imp.sum.held')} value={held} detail={reasonLine(job, t) || undefined} />
        {outcome && (
          <Stat label={t('xr.imp.sum.source')} value={outcome.withSourceAnswer} detail={detail} />
        )}
      </Stats>
      <div className="x-actions">
        {held > 0 && (
          <Button
            variant="primary"
            icon={ClipboardCheck}
            onClick={() => void navigate('/imports/quality')}
          >
            {fill(t('xr.imp.sum.review'), { n: held })}
          </Button>
        )}
        <Button
          icon={Play}
          variant={held > 0 ? 'secondary' : 'primary'}
          onClick={() => void navigate(`/banks/${job.bankId}`)}
        >
          {t('xr.imp.sum.bank')}
        </Button>
      </div>
    </PageSection>
  );
}
