import { useCallback, useState } from 'react';
import { errorMessageKey } from '../../platform/api/messages.js';
import { useQuery } from '../../platform/api/use-query.js';
import { useAction } from '../../platform/forms/use-submit.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { fetchDrivers, fetchProviderAccess, KitError, kitCall } from './api.js';
import { useProviderState } from './use-provider-state.js';

/** A kit failure explains itself; QBank's own errors use their translated message. */
function useErrorText() {
  const { t } = useI18n();
  const [text, setText] = useState<string | null>(null);
  const show = useCallback(
    (error: unknown) =>
      setText(error instanceof KitError ? error.message : t(errorMessageKey(error))),
    [t],
  );
  return { text, show };
}

/**
 * Everything the providers screen shows (the T3 AI Providers Kit, DEC-30): every instance kept
 * live, the drivers the kit knows (their names), what this account may do (DEC-35), the last
 * failure in words, and checking every provider again.
 */
export function useProvidersPage() {
  const { state } = useProviderState();
  const drivers = useQuery(fetchDrivers).state;
  const access = useQuery(fetchProviderAccess).state;
  const error = useErrorText();
  const refreshAll = useAction(async () => {
    await kitCall('server.refreshProviders', { refreshModels: true }).catch(error.show);
  });
  const list = drivers.status === 'ready' ? drivers.data.drivers : null;
  const labels = new Map((list ?? []).map((d) => [d.driverKind, d.label]));
  /** Each instance with its driver's name and its stored config (none for a built-in one). */
  const entries = (state.status === 'ready' ? state.providers : []).map((provider) => ({
    provider,
    label: labels.get(provider.driver) ?? provider.driver,
    config: state.status === 'ready' ? state.instances[provider.instanceId] : undefined,
  }));
  return { state, access, drivers: list, entries, error, refreshAll };
}
