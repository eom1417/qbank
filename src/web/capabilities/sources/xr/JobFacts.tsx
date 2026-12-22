import type { MapSummary } from '../../../../contracts/document-map.js';
import type { ImportResponse } from '../../../../contracts/sources.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { Info } from '../../../design-system/components/xr/core/icons.js';
import { PageSection, Row, Rows } from '../../../design-system/components/xr/shell/AppShell.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { said } from '../said.js';

type T = (key: MessageKey) => string;
type Outcome = NonNullable<ImportResponse['outcome']>;
type Pipeline = NonNullable<NonNullable<ImportResponse['ai']>['pipeline']>;

/** A row only when its number says something. */
const counted = (title: string, n: number) => (n > 0 ? <Row title={title} aside={n} /> : null);

/**
 * What the file holds beyond the summary (M50), counted from its saved questions: what the job
 * did, and how many carry the book's explanation and pictures, were set aside or not found again.
 */
function OutcomeRows({ outcome, t }: { outcome: Outcome; t: T }) {
  const what = t(`import.outcome.${outcome.operation}`);
  return (
    <>
      <Row title={outcome.retried ? `${what} ${t('import.outcome.retried')}` : what} aside={null} />
      <Row title={t('import.outcome.explanation')} aside={outcome.withExplanation} />
      <Row title={t('import.outcome.pictures')} aside={outcome.withPictures} />
      {counted(t('import.outcome.setAside'), outcome.setAside)}
      {counted(t('import.outcome.notFoundAgain'), outcome.notFoundAgain)}
    </>
  );
}

/** What the map of the file says (DEC-49): how it was made, pages by kind, chapters, unplaced. */
function MapRows({ map, t }: { map: MapSummary; t: T }) {
  const kinds = map.kinds.map(({ kind, pages }) => `${said(t, 'import.map.kind', kind)} ${pages}`);
  return (
    <>
      <Row
        title={t('import.map.title')}
        meta={said(t, 'import.map.strategy', map.strategy)}
        aside={<bdi>{kinds.join(' · ')}</bdi>}
      />
      {counted(t('import.map.sampled'), map.sampled)}
      {counted(t('import.map.restarts'), map.restarts)}
      {map.unmapped.length > 0 && (
        <Row
          title={t('import.map.unmapped')}
          aside={<bdi>{map.unmapped.map((u) => u.page).join(', ')}</bdi>}
        />
      )}
    </>
  );
}

/** What a pipeline import learnt of its file (M34 P6): tier, document type, unknown pages. */
function PipelineRows({ job, facts, t }: { job: ImportResponse; facts: Pipeline; t: T }) {
  const tier = job.ai?.tier;
  return (
    <>
      {tier && <Row title={t('import.report.tier')} aside={t(`import.tier.${tier}`)} />}
      {facts.family && (
        <Row title={t('import.report.family')} aside={said(t, 'import.family', facts.family)} />
      )}
      {facts.unknownPages.length > 0 && (
        <Row
          title={t('import.report.unknownPages')}
          aside={<bdi>{facts.unknownPages.join(', ')}</bdi>}
        />
      )}
      {facts.map && <MapRows map={facts.map} t={t} />}
    </>
  );
}

/** The import's facts once it ended: its outcome, and what the pipeline learnt of the file. */
export function JobFacts({ job }: { job: ImportResponse }) {
  const { t } = useI18n();
  const facts = job.ai?.pipeline ?? null;
  if (!job.outcome && !facts) return null;
  return (
    <PageSection title={t('xr.g5.job.facts')}>
      {facts && !facts.measured && <Callout icon={Info}>{t('import.report.unmeasured')}</Callout>}
      <Rows label={t('xr.g5.job.facts')}>
        {job.outcome && <OutcomeRows outcome={job.outcome} t={t} />}
        {facts && <PipelineRows job={job} facts={facts} t={t} />}
      </Rows>
    </PageSection>
  );
}

const span = (values: readonly number[]) =>
  values.length < 2 ? values.join(', ') : `${Math.min(...values)}–${Math.max(...values)}`;

/** Where an issue is: its pages, and its lines when known. */
function placeOf(issue: ImportResponse['detectionIssues'][number], t: T) {
  const pages = fill(t('xr.g5.job.issue.pages'), { pages: span(issue.pages) });
  if (issue.lines.length === 0) return pages;
  return `${pages} · ${fill(t('xr.g5.job.issue.lines'), { lines: span(issue.lines) })}`;
}

/** What detection could not settle in the file, even for an import that used no AI. */
export function DetectionIssues({ job }: { job: ImportResponse }) {
  const { t } = useI18n();
  const issues = job.detectionIssues;
  if (issues.length === 0) return null;
  const title = fill(t('xr.g5.job.issues'), { n: issues.length });
  return (
    <PageSection title={title}>
      <Rows label={title}>
        {issues.map((issue, i) => (
          <Row
            key={i}
            title={said(t, 'import.check', issue.check)}
            meta={
              <>
                <bdi>{placeOf(issue, t)}</bdi>
                {issue.detail && (
                  <>
                    {' · '}
                    <bdi>{issue.detail}</bdi>
                  </>
                )}
              </>
            }
          />
        ))}
      </Rows>
    </PageSection>
  );
}
