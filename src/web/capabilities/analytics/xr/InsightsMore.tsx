import { useCallback } from 'react';
import { useNavigate } from 'react-router';
import type { ImportQualityResponse } from '../../../../contracts/analytics.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { DataTable, type Column } from '../../../design-system/components/xr/core/Data.js';
import { Callout, InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import {
  MessageSquareExclamationPoint,
  Play,
} from '../../../design-system/components/xr/core/icons.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { fetchImportQuality, fetchSuggestion, fetchSummary } from '../api.js';

type Source = ImportQualityResponse['sources'][number];
type T = (key: MessageKey) => string;

/** One useful next session (FR-16-010): due, else weak, else a mix, else new questions. */
export function NextSession({ bank }: { bank: string }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { state } = useQuery(useCallback(() => fetchSuggestion(bank), [bank]));
  if (state.status !== 'ready') return null;
  const { kind } = state.data;
  const go = () => void navigate(`/study${bank ? `?bank=${bank}` : ''}`);
  const action = kind !== null && (
    <Button size="compact" variant="primary" icon={Play} onClick={go}>
      {t('analytics.suggestion.go')}
    </Button>
  );
  return (
    <PageSection title={t('analytics.suggestion')} actions={action}>
      <p className="x-hint">
        {kind === null ? t('analytics.suggestion.none') : t(`analytics.suggestion.${kind}`)}
      </p>
    </PageSection>
  );
}

/** Wrong answers reported as a question problem may be the question's fault (FR-16-009). */
export function QuestionFault({ bank }: { bank: string }) {
  const { t } = useI18n();
  const { state } = useQuery(useCallback(() => fetchSummary(bank), [bank]));
  const n = state.status === 'ready' ? state.data.possibleQuestionProblems : 0;
  if (n === 0) return null;
  return (
    <div className="x-callout-line">
      <Callout icon={MessageSquareExclamationPoint}>{fill(t('xr.gaps6.fault'), { n })}</Callout>
    </div>
  );
}

const qualityColumns = (t: T): Column<Source>[] => [
  { key: 'file', label: t('xr.gaps6.quality.file'), render: (s) => <bdi>{s.fileName}</bdi> },
  { key: 'found', label: t('analytics.imports.found'), numeric: true, render: (s) => s.found },
  {
    key: 'ready',
    label: t('analytics.imports.eligible'),
    numeric: true,
    render: (s) => s.eligible,
  },
  {
    key: 'held',
    label: t('analytics.imports.review'),
    numeric: true,
    render: (s) => s.needsReview,
  },
  {
    key: 'dup',
    label: t('analytics.imports.duplicates'),
    numeric: true,
    secondary: true,
    render: (s) => s.duplicates,
  },
  {
    key: 'missing',
    label: t('analytics.imports.missing'),
    numeric: true,
    secondary: true,
    render: (s) => s.missingAnswers,
  },
  {
    key: 'pictures',
    label: t('analytics.imports.pictures'),
    numeric: true,
    secondary: true,
    render: (s) => s.pictures,
  },
];

/** What each import of one bank gave, apart from learning (FR-16-007, UAT-067). */
export function ImportQuality({ bank }: { bank: string }) {
  const { t } = useI18n();
  const { state } = useQuery(useCallback(() => fetchImportQuality(bank), [bank]));
  if (state.status === 'error') return <InlineStatus tone="danger">{t(state.error)}</InlineStatus>;
  if (state.status !== 'ready' || state.data.sources.length === 0) return null;
  return (
    <PageSection title={t('analytics.imports')}>
      <DataTable
        caption={t('analytics.imports')}
        columns={qualityColumns(t)}
        rows={state.data.sources}
        rowKey={(s) => s.sourceId}
      />
    </PageSection>
  );
}
