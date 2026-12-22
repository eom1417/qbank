import { useMemo } from 'react';
import type { DueResponse } from '../../../../contracts/study.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import { History, Play } from '../../../design-system/components/xr/core/icons.js';
import { PageSection, Row, Rows } from '../../../design-system/components/xr/shell/AppShell.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { useDuePlan } from '../../../capabilities/study/use-due-plan.js';
import type { HomeData } from './home-data.js';

/** A study scope holds at most 20 banks; the server reads no more. */
const MOST_BANKS = 20;
/** Due questions listed on Home; the review session holds every one of them. */
const SHOWN = 5;

/** Nothing due: how many new and weak questions there are instead (UAT-063). */
function Instead({ alternatives }: { alternatives: DueResponse['alternatives'] }) {
  const { t } = useI18n();
  return (
    <>
      <p className="x-hint">{fill(t('xr.gaps6.due.none'), alternatives)}</p>
      <div className="x-actions">
        <a href="/study">{t('plan.alt.go')}</a>
      </div>
    </>
  );
}

/** Each due question with why it is due: right answers in a row, and the interval it reached. */
function DueRows({ items }: { items: DueResponse['items'] }) {
  const { t } = useI18n();
  return (
    <Rows label={t('xr.gaps6.due.title')}>
      {items.slice(0, SHOWN).map((item) => (
        <Row
          key={item.questionId}
          icon={History}
          title={
            <span className="x-excerpt" dir="auto">
              {item.excerpt}
            </span>
          }
          meta={fill(t('xr.gaps6.due.why'), { streak: item.streak, days: item.intervalDays })}
        />
      ))}
    </Rows>
  );
}

function DuePlan({ bankIds }: { bankIds: readonly string[] }) {
  const { t } = useI18n();
  const { state, start } = useDuePlan(bankIds);
  if (state.status !== 'ready') return null;
  const due = state.data;
  const nothing = due.count === 0 && due.alternatives.new + due.alternatives.weak === 0;
  if (nothing) return null;
  const review = due.count > 0 && (
    <Button
      size="compact"
      variant="primary"
      icon={Play}
      disabled={start.busy}
      onClick={() => void start.run(due.count)}
    >
      {fill(t('xr.gaps6.due.start'), { n: due.count })}
    </Button>
  );
  return (
    <PageSection title={t('xr.gaps6.due.title')} actions={review}>
      {due.count === 0 ? (
        <Instead alternatives={due.alternatives} />
      ) : (
        <DueRows items={due.items} />
      )}
      {start.error && <InlineStatus tone="danger">{t(start.error)}</InlineStatus>}
      <p className="x-hint">{t('plan.free')}</p>
    </PageSection>
  );
}

/**
 * Today's plan (FR-15-005, UAT-063): the questions due for review with why, or what to study
 * instead. Only a suggestion: any bank or kind can always be studied.
 */
export function DueSection({ banks }: { banks: HomeData['banks'] }) {
  const ids = useMemo(() => (banks?.banks ?? []).slice(0, MOST_BANKS).map((b) => b.id), [banks]);
  if (ids.length === 0) return null;
  return <DuePlan bankIds={ids} />;
}
