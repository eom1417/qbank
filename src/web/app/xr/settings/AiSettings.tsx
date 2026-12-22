import { useNavigate } from 'react-router';
import type { ProviderView } from '../../../../contracts/providers.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Badge, Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { Settings, Sparkles } from '../../../design-system/components/xr/core/icons.js';
import { PageSection, Row, Rows } from '../../../design-system/components/xr/shell/AppShell.js';
import { peekProviderState } from '../../../capabilities/providers/api.js';
import { ImportProvider } from '../../../capabilities/providers/xr/ImportProvider.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';

type Status = 'connected' | 'needs-sign-in' | 'error' | 'off';

const BADGES: Record<Status, [MessageKey, 'success' | 'warning' | 'danger' | 'neutral']> = {
  connected: ['xr.ai.connected', 'success'],
  'needs-sign-in': ['xr.ai.signIn', 'warning'],
  error: ['xr.ai.error', 'danger'],
  off: ['xr.ai.off', 'neutral'],
};

/** What one linked provider can do now, from the providers kit's own state. */
function statusOf(provider: ProviderView): Status {
  if (!provider.enabled || provider.status === 'disabled') return 'off';
  if (provider.status === 'error') return 'error';
  return provider.auth.status === 'authenticated' ? 'connected' : 'needs-sign-in';
}

function ProviderRows({ providers }: { providers: readonly ProviderView[] }) {
  const { t } = useI18n();
  if (providers.length === 0) return <p className="x-hint">{t('xr.ai.none')}</p>;
  return (
    <Rows label={t('xr.ai.providers')}>
      {providers.map((p) => {
        const [label, tone] = BADGES[statusOf(p)];
        return (
          <Row
            key={p.instanceId}
            icon={Sparkles}
            title={p.displayName ?? p.driver}
            aside={<Badge tone={tone}>{t(label)}</Badge>}
            href="/settings/providers"
          />
        );
      })}
    </Rows>
  );
}

/**
 * Providers and capabilities: optional, off by default, each capability on its own (DEC-48/54).
 * Linking a provider turns nothing on; each import and each action asks for its own capability.
 * No secret is ever shown here: the providers kit keeps them and redacts them.
 */
export function AiSettings() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { state } = useQuery(peekProviderState);
  return (
    <PageSection title={t('xr.ai.title')}>
      <Callout icon={Sparkles}>{t('xr.ai.about')}</Callout>
      {state.status === 'ready' && <ProviderRows providers={state.data.providers} />}
      {state.status === 'error' && <p className="x-hint">{t(state.error)}</p>}
      <ImportProvider />
      <p className="x-hint">{t('xr.ai.capabilities')}</p>
      <div className="x-actions">
        <Button icon={Settings} onClick={() => void navigate('/settings/providers')}>
          {t('xr.ai.manage')}
        </Button>
      </div>
    </PageSection>
  );
}
