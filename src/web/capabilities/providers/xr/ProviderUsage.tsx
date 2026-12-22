import type { ProviderView } from '../../../../contracts/providers.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { DataTable, type Column } from '../../../design-system/components/xr/core/Data.js';
import { Badge, ProgressBar } from '../../../design-system/components/xr/core/Feedback.js';
import { useDates } from '../../../platform/i18n/dates.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { useModelTest, useResetCredit } from '../use-provider-tasks.js';

type Model = ProviderView['models'][number];

/** The subscription's usage windows (session, weekly…), when they reset, and reset credits. */
export function ProviderLimits({ provider }: { provider: ProviderView }) {
  const { t } = useI18n();
  const when = useDates().moment;
  const consume = useResetCredit(provider.instanceId);
  const limits = provider.usageLimits;
  if (!limits || limits.windows.length === 0) return null;
  const credits = limits.resetCredits?.availableCount ?? 0;
  return (
    <div className="x-form">
      <h3 className="x-section-title">{t('providers.limits')}</h3>
      {limits.windows.map((w) => (
        <div key={w.id}>
          <p className="x-hint">
            {w.label}: {Math.round(w.usedPercent)}%
            {w.resetsAt && ` · ${t('providers.resetsAt')} ${when(w.resetsAt)}`}
          </p>
          <ProgressBar value={Math.round(w.usedPercent)} max={100} label={w.label} size="thin" />
        </div>
      ))}
      {credits > 0 && (
        <div className="x-actions">
          <Button size="compact" disabled={consume.busy} onClick={() => void consume.run()}>
            {t('providers.useResetCredit')} ({credits})
          </Button>
        </div>
      )}
    </div>
  );
}

/** A real test turn of one model, and what came back. */
function ModelTest({ provider, slug }: { provider: ProviderView; slug: string }) {
  const { t } = useI18n();
  const test = useModelTest(provider, slug);
  const tone = test.result === 'ready' ? 'success' : 'warning';
  return (
    <span className="x-cell-actions">
      {test.ready && (
        <Button size="compact" disabled={test.state === 'busy'} onClick={() => void test.run()}>
          {t('providers.test')}
        </Button>
      )}
      {test.result && <Badge tone={tone}>{t(`providers.test.${test.result}` as MessageKey)}</Badge>}
    </span>
  );
}

/** The models this account can use, from the kit's catalog, each with its own test. */
export function ProviderModels({ provider }: { provider: ProviderView }) {
  const { t } = useI18n();
  if (provider.models.length === 0) return null;
  const columns: Column<Model>[] = [
    { key: 'name', label: t('providers.models'), render: (m) => <bdi>{m.name || m.slug}</bdi> },
    {
      key: 'default',
      label: <span className="x-sr">{t('xr.providers.default')}</span>,
      render: (m) => m.isDefault && <Badge tone="accent">{t('xr.providers.default')}</Badge>,
    },
    {
      key: 'test',
      label: <span className="x-sr">{t('providers.test')}</span>,
      render: (m) => <ModelTest provider={provider} slug={m.slug} />,
    },
  ];
  return (
    <details>
      <summary>
        {t('providers.models')} ({provider.models.length})
      </summary>
      <DataTable
        caption={t('providers.models')}
        columns={columns}
        rows={provider.models}
        rowKey={(m) => m.slug}
      />
    </details>
  );
}
