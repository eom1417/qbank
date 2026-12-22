import { Callout } from '../../design-system/components/xr/core/Feedback.js';
import { TriangleExclamationPoint } from '../../design-system/components/xr/core/icons.js';
import { useQuery } from '../../platform/api/use-query.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { fetchHealth } from './api.js';

/** On the home screen, only when something needs attention; quiet otherwise (M17.3). */
export function HealthNotice() {
  const { t } = useI18n();
  const { state } = useQuery(fetchHealth);
  if (state.status !== 'ready') return null;
  // A failed import has its own row under "Needs you", with its file and a link to its report.
  const first = state.data.problems.find((problem) => problem !== 'import_failed');
  if (!first) return null;
  return (
    <Callout icon={TriangleExclamationPoint} tone="warning">
      {t(`health.problem.${first}`)} <a href="/settings?section=health">{t('health.open')}</a>
    </Callout>
  );
}
