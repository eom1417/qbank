import { useCallback } from 'react';
import type { ImportResponse, MediaListResponse } from '../../../../contracts/sources.js';
import { Badge } from '../../../design-system/components/xr/core/Feedback.js';
import { PageSection, Row, Rows } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { fetchImportMedia, mediaSrc } from '../api.js';
import { enhanceWords } from '../enhance-words.js';
import { useMediaAlt } from '../media-alt.js';
import { said } from '../said.js';

type T = (key: MessageKey) => string;
type Ai = NonNullable<ImportResponse['ai']>;
type Media = MediaListResponse['media'][number];

/** What a rules-and-AI import's AI step did (not the pipeline's, which says it by its stops). */
function stepOutcome(job: ImportResponse, t: T) {
  const outcome = job.aiOutcome;
  if (job.ai?.mode === 'pipeline' || !outcome || outcome === 'not_used') return null;
  if (outcome === 'done') return t('import.ai.done');
  if (outcome === 'not_ready') return t('import.ai.notReady');
  return `${t('import.ai.stopped')} (${said(t, 'ai.status', outcome)})`;
}

/** An AI that was refused or stopped is put right on the providers screen (M27). */
const aiStopped = (job: ImportResponse) =>
  !['done', 'not_used', null].includes(job.aiOutcome ?? null);

/** The tokens one pipeline lesson used, estimated where the provider reported none. */
function usageLine(row: Ai['usage'][number], t: T) {
  const line = fill(t('xr.g5.job.usage'), {
    calls: row.calls,
    input: row.inputTokens,
    output: row.outputTokens,
  });
  return row.estimated ? `${line} (${t('import.usage.estimated')})` : line;
}

function AiRows({ ai, t }: { ai: Ai; t: T }) {
  const name = (model: string | undefined) => model ?? ai.model ?? t('ai.model.default');
  const solvers = `${name(ai.models.first)} + ${name(ai.models.second)}`;
  const improvements = enhanceWords(ai.enhance, t);
  return (
    <>
      <Row title={t('triage.role.improver')} aside={<bdi>{name(ai.models.improver)}</bdi>} />
      <Row title={t('triage.role.solvers')} aside={<bdi>{solvers}</bdi>} />
      <Row title={t('triage.role.judge')} aside={<bdi>{name(ai.models.judge)}</bdi>} />
      <Row
        title={t('enhance.title')}
        meta={improvements.length > 0 ? improvements.join(' · ') : t('xr.g5.job.noImprove')}
      />
      {ai.usage.map((row) => (
        <Row
          key={`${row.lesson} ${row.model}`}
          title={<bdi>{`${row.lesson} · ${row.model}`}</bdi>}
          meta={usageLine(row, t)}
        />
      ))}
    </>
  );
}

/** Which models played each role, what they improved, and what each AI step used (DEC-33, M34). */
export function JobAi({ job }: { job: ImportResponse }) {
  const { t } = useI18n();
  const { ai } = job;
  const outcome = stepOutcome(job, t);
  if (!ai && !outcome) return null;
  return (
    <PageSection title={t('xr.g5.job.ai')}>
      {outcome && <p className="x-hint">{outcome}</p>}
      {aiStopped(job) && <a href="/settings/providers">{t('import.ai.openProviders')}</a>}
      {ai && (
        <Rows label={t('xr.g5.job.ai')}>
          <AiRows ai={ai} t={t} />
        </Rows>
      )}
    </PageSection>
  );
}

function Picture({ media }: { media: Media }) {
  const { t } = useI18n();
  const alt = useMediaAlt()(media);
  return (
    <li className="x-issue">
      <figure className="x-screen-page">
        <a href={mediaSrc(media.id)} target="_blank" rel="noreferrer">
          <img src={mediaSrc(media.id)} alt={alt} loading="lazy" />
        </a>
        <figcaption className="x-hint">
          <bdi>{fill(t('xr.g5.job.picture'), { alt, page: media.page })}</bdi>
        </figcaption>
      </figure>
      <p className="x-actions">
        {media.link === 'uncertain' && <Badge tone="warning">{t('xr.g5.pic.uncertain')}</Badge>}
        {media.lowQuality && <Badge tone="warning">{t('xr.g5.pic.low')}</Badge>}
      </p>
    </li>
  );
}

/** The pictures and tables the import kept, each with its question (M5). */
export function JobPictures({ job }: { job: ImportResponse }) {
  const { t } = useI18n();
  const id = job.id;
  const { state } = useQuery(useCallback(() => fetchImportMedia(id), [id]));
  if (state.status !== 'ready' || state.data.media.length === 0) return null;
  const { media } = state.data;
  return (
    <PageSection title={fill(t('xr.g5.job.pictures'), { n: media.length })}>
      <ul className="x-issues">
        {media.map((m) => (
          <Picture key={m.id} media={m} />
        ))}
      </ul>
    </PageSection>
  );
}
