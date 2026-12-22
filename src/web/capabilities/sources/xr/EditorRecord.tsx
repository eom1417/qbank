import { useI18n } from '../../../platform/i18n/i18n.js';
import { useCallback } from 'react';
import type { ReportView } from '../../../../contracts/review.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Badge, InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import { Check } from '../../../design-system/components/xr/core/icons.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { fill } from '../../../platform/i18n/fill.js';
import { fetchReports, resolveReport } from '../../review/api.js';
import { mediaSrc } from '../api.js';
import type { Editor } from './use-editor.js';

/** The question's figures and tables as kept (M5); an uncertain link is said, not hidden. */
export function EditorPictures({ ed }: { ed: Editor }) {
  const { t } = useI18n();
  const { pictures } = ed.q;
  if (pictures.length === 0) return null;
  return (
    <PageSection title={fill(t('xr.g5.pic.title'), { n: pictures.length })}>
      <ul className="x-issues">
        {pictures.map((p, i) => (
          <li key={p.id} className="x-issue">
            <figure className="x-screen-page">
              <img
                src={mediaSrc(p.id)}
                alt={fill(t(`xr.g5.pic.${p.kind}`), { n: i + 1 })}
                loading="lazy"
              />
            </figure>
            <p className="x-actions">
              {!p.certain && <Badge tone="warning">{t('xr.g5.pic.uncertain')}</Badge>}
              {p.lowQuality && <Badge tone="warning">{t('xr.g5.pic.low')}</Badge>}
            </p>
          </li>
        ))}
      </ul>
    </PageSection>
  );
}

function Report({ report, onResolve }: { report: ReportView; onResolve(): void }) {
  const { t, locale } = useI18n();
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
  return (
    <li className="x-issue">
      <p className="x-actions">
        <Badge tone={report.resolved ? 'neutral' : 'warning'}>
          {t(`xr.g5.rep.${report.kind}`)}
        </Badge>
        <span className="x-hint">{date.format(new Date(report.createdAt))}</span>
      </p>
      {report.comment && (
        <p>
          <bdi>{report.comment}</bdi>
        </p>
      )}
      {report.resolved ? (
        <InlineStatus tone="quiet" icon={Check}>
          {t('xr.g5.rep.handled')}
        </InlineStatus>
      ) : (
        <div className="x-actions">
          <Button size="compact" onClick={onResolve}>
            {t('xr.g5.rep.resolve')}
          </Button>
        </div>
      )}
    </li>
  );
}

/**
 * Reports raised while studying (FR-09-010): they ask for a look and change nothing alone. Marking
 * one handled also updates what holds the question.
 */
export function EditorReports({ ed }: { ed: Editor }) {
  const { t } = useI18n();
  const id = ed.q.id;
  const { state, reload } = useQuery(useCallback(() => fetchReports(id), [id]));
  const resolve = useAction(async (reportId: string) => {
    await resolveReport(reportId);
    reload();
    ed.reloadReports();
  });
  if (state.status !== 'ready' || state.data.reports.length === 0) return null;
  return (
    <PageSection title={t('xr.g5.rep.title')}>
      <ul className="x-issues">
        {state.data.reports.map((r) => (
          <Report key={r.id} report={r} onResolve={() => void resolve.run(r.id)} />
        ))}
      </ul>
      {resolve.error && <InlineStatus tone="danger">{t(resolve.error)}</InlineStatus>}
    </PageSection>
  );
}
