import { useState } from 'react';
import type { InstanceConfig, ProviderView } from '../../../../contracts/providers.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { ConfirmDialog } from '../../../design-system/components/xr/core/Confirm.js';
import { Badge } from '../../../design-system/components/xr/core/Feedback.js';
import { SelectField } from '../../../design-system/components/xr/core/Inputs.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { useProviderAccess } from '../access.js';
import type { CodexSetupMode } from '../instances.js';
import { authWho, signsInHere } from '../provider-view.js';
import { useCodexSetup, useProviderButtons } from '../use-provider-tasks.js';
import { CliSignIn } from './CliSignIn.js';
import { KitSignIn } from './KitSignIn.js';
import { ProviderLimits, ProviderModels } from './ProviderUsage.js';

interface SectionProps {
  provider: ProviderView;
  label: string;
  config: InstanceConfig | undefined;
  onError(error: unknown): void;
}

/** The kit's "ghost" weight is the design system's quiet button. */
const weight = (v: 'primary' | 'secondary' | 'ghost') => (v === 'ghost' ? 'quiet' : v);

const TONES = {
  ready: 'success',
  warning: 'warning',
  error: 'danger',
  disabled: 'neutral',
} as const;

/** Who is signed in, the kit's own message, and the installed version. */
function Facts({ provider, config }: Pick<SectionProps, 'provider' | 'config'>) {
  const { t } = useI18n();
  const who = authWho(provider);
  const message = provider.message && !signsInHere(provider, config) ? provider.message : null;
  return (
    <>
      <p className="x-hint">
        {t(`providers.auth.${provider.auth.status}`)}
        {who && ': '}
        {who && <bdi>{who}</bdi>}
      </p>
      {message && <p className="x-hint">{message}</p>}
      {!provider.installed && <p className="x-hint">{t('providers.notInstalled')}</p>}
      {provider.version && (
        <p className="x-hint">
          {t('providers.version')} <bdi>{provider.version}</bdi>
        </p>
      )}
    </>
  );
}

/** How Codex signs in (operator only): its copy on this computer, or QBank's own copy. */
function CodexSetup({ provider, config, onError }: Omit<SectionProps, 'label'>) {
  const { t } = useI18n();
  const setup = useCodexSetup(provider, config, onError);
  if (!setup.shown) return null;
  const options = [
    { value: 'existing' as CodexSetupMode, label: t('providers.codex.existing') },
    { value: 'managed' as CodexSetupMode, label: t('providers.codex.managed') },
  ];
  return (
    <SelectField
      label={t('providers.codex.setup')}
      value={setup.mode}
      options={options}
      disabled={setup.change.busy}
      onChange={(mode) => void setup.change.run(mode)}
    />
  );
}

/** On and off, check, install, update, sign out; an added instance can also be removed. */
function Actions({ provider, config, onError }: Omit<SectionProps, 'label'>) {
  const { t } = useI18n();
  const actions = useProviderButtons(provider, config, onError);
  const [removing, setRemoving] = useState(false);
  const { remove } = actions;
  return (
    <div className="x-actions">
      {actions.buttons.map((b) => (
        <Button
          key={b.key}
          size="compact"
          variant={weight(b.variant)}
          disabled={actions.busy}
          onClick={b.press}
        >
          {b.text}
        </Button>
      ))}
      {remove && (
        <Button size="compact" variant="quiet" onClick={() => setRemoving(true)}>
          {t('providers.remove')}
        </Button>
      )}
      <ConfirmDialog
        open={removing}
        title={t('providers.remove')}
        confirm={t('providers.confirmRemove')}
        cancel={t('xr.providers.keep')}
        tone="danger"
        onConfirm={() => remove?.()}
        onClose={() => setRemoving(false)}
      >
        <p>{t('xr.providers.remove.body')}</p>
      </ConfirmDialog>
    </div>
  );
}

/** One provider instance: status, sign-in, usage limits, models and every action it allows. */
export function ProviderSection({ provider, label, config, onError }: SectionProps) {
  const { t } = useI18n();
  const access = useProviderAccess();
  const badges = (
    <span className="x-actions">
      <Badge tone={TONES[provider.status]}>{t(`providers.status.${provider.status}`)}</Badge>
      {provider.badgeLabel && <Badge>{provider.badgeLabel}</Badge>}
    </span>
  );
  return (
    <PageSection title={provider.displayName ?? label} actions={badges}>
      <Facts provider={provider} config={config} />
      {access.signIn && access.operator && (
        <CodexSetup provider={provider} config={config} onError={onError} />
      )}
      {access.signIn && <KitSignIn provider={provider} onError={onError} />}
      {access.signIn && <CliSignIn provider={provider} config={config} onError={onError} />}
      <ProviderLimits provider={provider} />
      <ProviderModels provider={provider} />
      {access.signIn && <Actions provider={provider} config={config} onError={onError} />}
    </PageSection>
  );
}
