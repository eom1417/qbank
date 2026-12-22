import type { HealthResponse } from '../../../../contracts/health.js';
import { Badge, Callout } from '../../../design-system/components/xr/core/Feedback.js';
import {
  CircleCheck,
  TriangleExclamationPoint,
} from '../../../design-system/components/xr/core/icons.js';
import { PageSection, Row, Rows } from '../../../design-system/components/xr/shell/AppShell.js';
import { useDates } from '../../../platform/i18n/dates.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { healthLines } from '../health-lines.js';
import { useHealth } from '../use-health.js';

/** One row per part: an icon and words, never colour alone. */
function Parts({ health }: { health: HealthResponse }) {
  const { t } = useI18n();
  const when = useDates().moment;
  return (
    <Rows label={t('health.title')}>
      {healthLines(health, t, when).map((line) => {
        const status = line.ok ? (
          <Badge tone="success">{t('health.ok')}</Badge>
        ) : (
          <Badge tone="warning">{t('health.attention')}</Badge>
        );
        return (
          <Row
            key={line.key}
            icon={line.ok ? CircleCheck : TriangleExclamationPoint}
            title={line.label}
            meta={<bdi>{line.detail}</bdi>}
            aside={status}
          />
        );
      })}
    </Rows>
  );
}

/** What needs attention first, in words; or that everything works. */
function Problems({ problems }: { problems: HealthResponse['problems'] }) {
  const { t } = useI18n();
  if (problems.length === 0) return <p className="x-hint">{t('health.allGood')}</p>;
  return (
    <>
      {problems.map((problem) => (
        <Callout key={problem} icon={TriangleExclamationPoint} tone="warning">
          {t(`health.problem.${problem}`)}
        </Callout>
      ))}
    </>
  );
}

/**
 * The install's health (M17.3): one line per part, what needs attention, and where the log is.
 * Shown only when the server answers with it.
 */
export function HealthSection() {
  const { t } = useI18n();
  const health = useHealth();
  if (!health) return null;
  return (
    <PageSection title={t('health.title')}>
      <Problems problems={health.problems} />
      <Parts health={health} />
      {health.logFile && (
        <>
          <p className="x-hint">{t('health.log')}</p>
          <p className="x-code">
            <bdi>{health.logFile}</bdi>
          </p>
        </>
      )}
    </PageSection>
  );
}
