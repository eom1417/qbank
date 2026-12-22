import { useState } from 'react';
import type {
  DriverView,
  InstanceConfig,
  ModelTestResponse,
  ProviderView,
} from '../../../contracts/providers.js';
import { useAction } from '../../platform/forms/use-submit.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { useProviderAccess } from './access.js';
import { kitCall, testModel } from './api.js';
import {
  addInstance,
  codexSetupModeOf,
  removeInstance,
  setCodexSetupMode,
  type CodexSetupMode,
} from './instances.js';
import { providerActions } from './provider-actions.js';

/** A new instance of any driver the kit knows (featured first), with its API-key fields. */
export function useAddProvider(drivers: readonly DriverView[], onError: (error: unknown) => void) {
  const ordered = [...drivers].sort((a, b) => Number(b.featured) - Number(a.featured));
  const [driver, setDriver] = useState(ordered[0]?.driverKind ?? '');
  const [name, setName] = useState('');
  const [environment, setEnvironment] = useState<Record<string, string>>({});
  const chosen = ordered.find((candidate) => candidate.driverKind === driver);
  const add = useAction(async () => {
    await addInstance(driver, name, environment).then(() => {
      setName('');
      setEnvironment({});
    }, onError);
  });
  return { ordered, driver, setDriver, name, setName, environment, setEnvironment, chosen, add };
}

/** One provider action at a time; a failure is said in words, never thrown at the screen. */
const useProviderRun = (onError: (error: unknown) => void) =>
  useAction(async (work: () => Promise<unknown>) => {
    await work().catch(onError);
  });

/** An added instance can be removed; the built-in default instance of a driver cannot. */
export const isRemovable = (provider: ProviderView, config: InstanceConfig | undefined) =>
  config !== undefined && provider.instanceId !== provider.driver;

/** How Codex signs in: the copy already signed in here, or QBank's own managed copy. */
export function useCodexSetup(
  provider: ProviderView,
  config: InstanceConfig | undefined,
  onError: (error: unknown) => void,
) {
  // The built-in Codex instance has no stored settings until its first change.
  const current = config ?? { driver: provider.driver, enabled: provider.enabled };
  const change = useAction(async (mode: CodexSetupMode) => {
    await setCodexSetupMode(provider.instanceId, current, mode).catch(onError);
  });
  return { mode: codexSetupModeOf(current), change, shown: provider.driver === 'codex' };
}

/** Spending one of the subscription's reset credits (the kit's own call). */
export const useResetCredit = (instanceId: string) =>
  useAction(async () => {
    await kitCall('provider.consumeResetCredit', { instanceId });
  });

type TestState = 'idle' | 'busy' | ModelTestResponse['status'];

/** A real test turn of one model: the list says what the kit offers, the test that it runs. */
export function useModelTest(provider: ProviderView, slug: string) {
  const [state, setState] = useState<TestState>('idle');
  const run = async () => {
    setState('busy');
    setState(
      await testModel({ instanceId: provider.instanceId, model: slug }).catch(
        () => 'unexpected' as const,
      ),
    );
  };
  const ready = provider.enabled && provider.auth.status === 'authenticated';
  const result = state === 'idle' || state === 'busy' ? null : state;
  return { state, run, ready, result };
}

/**
 * Every action a provider offers now (DEC-35: maintenance for the operator only), as buttons
 * that run one at a time, and its removal when it is an added instance.
 */
export function useProviderButtons(
  provider: ProviderView,
  config: InstanceConfig | undefined,
  onError: (error: unknown) => void,
) {
  const { t } = useI18n();
  const { operator } = useProviderAccess();
  const run = useProviderRun(onError);
  const buttons = providerActions(provider, config, operator).map((action) => ({
    key: action.key,
    variant: action.variant,
    text: action.detail ? `${t(action.label)} ${action.detail}` : t(action.label),
    press: () => void run.run(action.work),
  }));
  const remove = isRemovable(provider, config)
    ? () => void run.run(() => removeInstance(provider.instanceId))
    : null;
  return { busy: run.busy, buttons, remove };
}
