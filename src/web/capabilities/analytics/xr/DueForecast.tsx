import { useCallback } from 'react';
import { useNavigate } from 'react-router';
import type { DueForecastResponse } from '../../../../contracts/analytics.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { DataTable, type Column } from '../../../design-system/components/xr/core/Data.js';
import { InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import { RotateCcw } from '../../../design-system/components/xr/core/icons.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { fetchBanks } from '../../library/api.js';
import { startStudy } from '../../study/api.js';
import { fetchDueForecast } from '../api.js';

type Day = DueForecastResponse['days'][number];

/** The learner's own zone: the forecast's days are their days. */
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

/** At most this many banks and questions in one session (the study scope's limits). */
const MOST_BANKS = 20;
const MOST_QUESTIONS = 200;

/** Starts a review of what is due now in the chosen bank, or in the account's banks. */
function useReviewDue(bank: string, dueNow: number) {
  const navigate = useNavigate();
  return useAction(async () => {
    const bankIds = bank ? [bank] : (await fetchBanks()).banks.map((b) => b.id);
    const scope = { bankIds: bankIds.slice(0, MOST_BANKS) };
    const session = await startStudy(scope, 'due', Math.min(dueNow, MOST_QUESTIONS));
    void navigate(`/study/sessions/${session.id}`);
  });
}

function ForecastTable({ days }: { days: readonly Day[] }) {
  const { t, locale } = useI18n();
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' });
  const name = (day: Day, i: number) =>
    i === 0 ? t('xr.insights.today') : weekday.format(new Date(`${day.date}T00:00:00Z`));
  const cols: Column<Day & { i: number }>[] = [
    { key: 'd', label: t('xr.insights.day'), render: (r) => name(r, r.i) },
    { key: 'n', label: t('xr.insights.due'), numeric: true, render: (r) => r.due },
  ];
  return (
    <DataTable
      caption={t('xr.insights.dueByDay')}
      columns={cols}
      rows={days.map((d, i) => ({ ...d, i }))}
      rowKey={(r) => r.date}
    />
  );
}

function ForecastSection({ bank, days }: { bank: string; days: readonly Day[] }) {
  const { t } = useI18n();
  const dueNow = days[0]?.due ?? 0;
  const total = days.reduce((n, d) => n + d.due, 0);
  const review = useReviewDue(bank, dueNow);
  const action = dueNow > 0 && (
    <Button
      size="compact"
      icon={RotateCcw}
      disabled={review.busy}
      onClick={() => void review.run()}
    >
      {t('xr.insights.reviewDue')}
    </Button>
  );
  return (
    <PageSection title={t('xr.insights.dueTitle')} actions={action}>
      {total === 0 ? (
        <p className="x-hint">{t('xr.insights.nothingDue')}</p>
      ) : (
        <ForecastTable days={days} />
      )}
      {review.error && <InlineStatus tone="danger">{t(review.error)}</InlineStatus>}
    </PageSection>
  );
}

/**
 * Review due in the next 7 days, from the spaced-repetition schedule (DEC-12, BE-26); the
 * review starts with what is due today, overdue included.
 */
export function DueForecast({ bank }: { bank: string }) {
  const { state } = useQuery(useCallback(() => fetchDueForecast(bank, zone()), [bank]));
  return state.status === 'ready' ? <ForecastSection bank={bank} days={state.data.days} /> : null;
}
