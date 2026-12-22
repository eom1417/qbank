import { useEffect, useState } from 'react';
import { z } from 'zod';
import {
  CliLoginView,
  type CliLoginMethod,
  type CliProvider,
  type InstanceConfig,
  type ProviderView,
} from '../../../contracts/providers.js';
import { apiRequest } from '../../platform/api/client.js';
import { useAction } from '../../platform/forms/use-submit.js';
import type { MessageKey } from '../../platform/i18n/i18n.js';
import { codexSetupModeOf, refreshInstance } from './instances.js';

/** The ways each provider signs in; the first is the recommended one. */
export const CLI_METHODS: Record<CliProvider, readonly CliLoginMethod[]> = {
  codex: ['codex.chatgpt', 'codex.apiKey'],
  claude: ['claude.subscription', 'claude.console'],
};

/** Codex in its own-CLI mode and Claude sign in this way; the kit signs in the others itself. */
export function cliOf(
  provider: ProviderView,
  config: InstanceConfig | undefined,
): CliProvider | null {
  if (provider.driver === 'claudeAgent') return 'claude';
  if (provider.driver !== 'codex') return null;
  const current = config ?? { driver: provider.driver, enabled: provider.enabled };
  return codexSetupModeOf(current) === 'existing' ? 'codex' : null;
}

/** QBank's own reasons in the owner's language; anything else is the CLI's own words. */
const REASONS: Record<string, MessageKey> = {
  cancelled: 'cliLogin.cancelled',
  replaced: 'cliLogin.replaced',
  cli_unavailable: 'cliLogin.unavailable',
};

/** Why a sign-in ended without success: QBank's own reason, else the CLI's words, else none. */
export function cliFailure(login: CliLoginView): { key: MessageKey } | { text: string } {
  const reason = login.status === 'expired' ? 'cliLogin.expired' : REASONS[login.message ?? ''];
  if (reason) return { key: reason };
  return login.message ? { text: login.message } : { key: 'cliLogin.failed' };
}

const path = (id: string, action = '') =>
  `/api/providers/login/${encodeURIComponent(id)}${action ? `/${action}` : ''}`;

const start = (method: CliLoginMethod, secret?: string) =>
  apiRequest(
    'POST',
    '/api/providers/login',
    CliLoginView,
    secret ? { method, secret } : { method },
  );

const cliLogout = (provider: CliProvider) =>
  apiRequest('POST', '/api/providers/logout', z.object({ signedOut: z.boolean() }), { provider });

/** Signing out of the provider's CLI, then checking the provider again. */
export const useCliSignOut = (instanceId: string) =>
  useAction(async (cli: CliProvider) => {
    await cliLogout(cli);
    await refreshInstance(instanceId);
  });

const ACTIVE = new Set(['starting', 'waiting', 'verifying']);
const POLL_MS = 1500;

/**
 * One sign-in through a provider's official CLI, followed until it ends; when it succeeds the
 * provider is checked again so its card shows the account at once.
 */
export function useCliLogin(instanceId: string, onError: (error: unknown) => void) {
  const [login, setLogin] = useState<CliLoginView | null>(null);
  const active = login !== null && ACTIVE.has(login.status);
  useEffect(() => {
    if (!login || !active) return;
    const timer = setTimeout(
      () => void apiRequest('GET', path(login.id), CliLoginView).then(setLogin).catch(onError),
      POLL_MS,
    );
    return () => clearTimeout(timer);
  }, [login, active, onError]);
  const done = login?.status === 'done';
  useEffect(() => {
    if (done) void refreshInstance(instanceId).catch(onError);
  }, [done, instanceId, onError]);
  const run = (task: Promise<CliLoginView>) => task.then(setLogin).catch(onError);
  return {
    login,
    active,
    start: (method: CliLoginMethod, secret?: string) => run(start(method, secret)),
    sendCode: (id: string, code: string) =>
      run(apiRequest('POST', path(id, 'code'), CliLoginView, { code })),
    cancel: (id: string) => run(apiRequest('POST', path(id, 'cancel'), CliLoginView, {})),
    close: () => setLogin(null),
  };
}

export type CliLogin = ReturnType<typeof useCliLogin>;
