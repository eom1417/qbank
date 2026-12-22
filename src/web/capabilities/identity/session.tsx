import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { z } from 'zod';
import {
  AccountResponse,
  AppMetaResponse,
  type AppMode,
  type SignInMethod,
  type SignInRequest,
  type SignUpRequest,
  type UpdateAccountRequest,
} from '../../../contracts/identity.js';
import { ApiError, apiRequest } from '../../platform/api/client.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { forgetPushHere, keepPushOnlyFor } from '../reminders/browser-push.js';

type SessionState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  /** The server did not answer: never shown as signed out, which would offer a wrong sign-in. */
  | { status: 'unreachable' }
  | { status: 'signed-in'; account: AccountResponse };

interface Session {
  state: SessionState;
  /** Local install (DEC-31) or accounts; null until the server says. */
  mode: AppMode | null;
  /** Who runs this server (DEC-40), from /api/meta; null on a local install or until known. */
  operatorName: string | null;
  /** The largest file the server takes; null until known. */
  maxUploadMb: number | null;
  /**
   * How people sign in here (DEC-42): pairing (local), password, or Google only. Named apart from
   * `signIn()` below; null until the server says.
   */
  signInMethod: SignInMethod | null;
  /** The signed-in account is this server's declared operator (the server still enforces it). */
  isOperator: boolean;
  /** Asks the server again after it did not answer (also done by itself every few seconds). */
  retry(): void;
  /** Local mode: pairs this browser with the install's pairing code. */
  pair(token: string): Promise<void>;
  signIn(input: SignInRequest): Promise<void>;
  signUp(input: SignUpRequest): Promise<void>;
  signOut(): Promise<void>;
  /** Saves profile/preferences on the server and applies the returned account. */
  updateAccount(changes: UpdateAccountRequest): Promise<void>;
  /** The owner agrees, once, to send imported files to their own AI provider (M34, Q8). */
  consentToAi(): Promise<void>;
}

const SessionContext = createContext<Session | null>(null);

/**
 * A pairing link carries its code after `#pair=`. It is read once per page load (not in an
 * effect, which may run twice) and removed from the address.
 */
function takePairingCode(): string | undefined {
  const match = /^#pair=([\w-]+)$/.exec(window.location.hash);
  if (!match) return undefined;
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
  return match[1];
}
const pairingCodeOnLoad = takePairingCode();

const pairWith = (token?: string) =>
  apiRequest('POST', '/api/local/pair', AccountResponse, token ? { token } : {});

/** Local mode: an unpaired browser pairs itself (this computer, or a pairing link). */
async function loadLocal(): Promise<SessionState> {
  const signedIn = await loadAccount();
  if (signedIn.status === 'signed-in') return signedIn;
  try {
    return { status: 'signed-in', account: await pairWith(pairingCodeOnLoad) };
  } catch {
    return { status: 'signed-out' };
  }
}

async function loadAccount(): Promise<SessionState> {
  try {
    return {
      status: 'signed-in',
      account: await apiRequest('GET', '/api/auth/me', AccountResponse),
    };
  } catch (error) {
    if (error instanceof ApiError && error.code === 'unauthenticated')
      return { status: 'signed-out' };
    throw error;
  }
}

/**
 * The account's saved language wins over this browser's local choice. Appearance, light or dark
 * and reading size are applied by the new experience's root from the same preferences.
 */
function useApplySavedPreferences(state: SessionState) {
  const { setLocale } = useI18n();
  const locale = state.status === 'signed-in' ? state.account.preferences.locale : null;
  useEffect(() => {
    if (locale) setLocale(locale);
  }, [locale, setLocale]);
}

/** Reminders another account turned on in this browser stop here once someone else signs in. */
function useOnlyOwnPush(state: SessionState) {
  const accountId = state.status === 'signed-in' ? state.account.id : null;
  useEffect(() => {
    if (accountId) void keepPushOnlyFor(accountId);
  }, [accountId]);
}

/** How often an unanswered start is retried by itself, so a restarted server is picked up. */
const RETRY_MS = 5000;

async function loadSession() {
  const meta = await apiRequest('GET', '/api/meta', AppMetaResponse);
  return { meta, state: await (meta.mode === 'local' ? loadLocal() : loadAccount()) };
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: 'loading' });
  const [meta, setMeta] = useState<AppMetaResponse | null>(null);
  useApplySavedPreferences(state);
  useOnlyOwnPush(state);
  const retry = useCallback(() => {
    loadSession().then(
      (loaded) => {
        setMeta(loaded.meta);
        setState(loaded.state);
      },
      () => setState({ status: 'unreachable' }),
    );
  }, []);
  useEffect(retry, [retry]);
  useEffect(() => {
    if (state.status !== 'unreachable') return;
    const timer = setInterval(retry, RETRY_MS);
    return () => clearInterval(timer);
  }, [state.status, retry]);
  const signedIn = (account: AccountResponse) => setState({ status: 'signed-in', account });
  const post = (path: string, body: unknown) => apiRequest('POST', path, AccountResponse, body);
  const session: Session = {
    state,
    mode: meta?.mode ?? null,
    operatorName: meta?.operatorName ?? null,
    maxUploadMb: meta?.maxUploadMb ?? null,
    signInMethod: meta?.signIn ?? null,
    isOperator: state.status === 'signed-in' && state.account.isOperator,
    retry,
    pair: async (token) => signedIn(await pairWith(token)),
    signIn: async (input) => signedIn(await post('/api/auth/sign-in', input)),
    signUp: async (input) => signedIn(await post('/api/auth/sign-up', input)),
    signOut: async () => {
      await forgetPushHere();
      await apiRequest('POST', '/api/auth/sign-out', z.null());
      setState({ status: 'signed-out' });
    },
    updateAccount: async (changes) =>
      signedIn(await apiRequest('PATCH', '/api/account', AccountResponse, changes)),
    consentToAi: async () => signedIn(await post('/api/account/ai-consent', {})),
  };
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside SessionProvider');
  return value;
}
