import type { HealthResponse } from '../../../contracts/health.js';
import { Alert, Card, CodeText, MutedText, Stack, Subtitle } from '../../design-system/index.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { healthLines } from './health-lines.js';
import { useHealth } from './use-health.js';

/** One line per part: a symbol and words (never colour alone), then the detail. */
function Line({ ok, label, detail }: { ok: boolean; label: string; detail: string }) {
  const { t } = useI18n();
  return (
    <MutedText>
      <span aria-hidden="true">{ok ? '✓' : '!'}</span> {label}: {detail} ·{' '}
      {t(ok ? 'health.ok' : 'health.attention')}
    </MutedText>
  );
}

function Lines({ health }: { health: HealthResponse }) {
  const { t, locale } = useI18n();
  const when = (iso: string) => new Date(iso).toLocaleString(locale);
  return (
    <Stack>
      {healthLines(health, t, when).map(({ key, ...line }) => (
        <Line key={key} {...line} />
      ))}
    </Stack>
  );
}

/** System health (M17.3): what works, what needs attention, and where the log is. In-app only. */
export function HealthCard() {
  const { t } = useI18n();
  const health = useHealth();
  if (!health) return null;
  return (
    <Card>
      <Stack>
        <Subtitle>{t('health.title')}</Subtitle>
        {health.problems.length === 0 ? (
          <Alert tone="success">{t('health.allGood')}</Alert>
        ) : (
          health.problems.map((problem) => (
            <Alert key={problem} tone="info">
              {t(`health.problem.${problem}`)}
            </Alert>
          ))
        )}
        <Lines health={health} />
        {health.logFile && (
          <>
            <MutedText>{t('health.log')}</MutedText>
            <CodeText>{health.logFile}</CodeText>
          </>
        )}
      </Stack>
    </Card>
  );
}
