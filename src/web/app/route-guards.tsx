import { useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { Landing } from '../capabilities/about/xr/Landing.js';
import { XrPair } from '../capabilities/identity/xr/XrPair.js';
import { useSession } from '../capabilities/identity/session.js';
import { HealthNotice } from '../capabilities/health/HealthNotice.js';
import { ProgressUnknown } from '../design-system/components/xr/core/Feedback.js';
import { useI18n } from '../platform/i18n/i18n.js';
import { StateScreen } from './xr/states/StateScreen.js';
import { XrHome } from './xr/home/XrHome.js';

/** Before the session is known: loading, or the server did not answer; null once it is known. */
function waiting(status: ReturnType<typeof useSession>['state']['status']): ReactNode {
  if (status === 'loading') return <Loading />;
  if (status === 'unreachable') return <StateScreen kind="unreachable" />;
  return null;
}

function Loading() {
  const { t } = useI18n();
  return <ProgressUnknown label={t('common.loading')} />;
}

/**
 * Private screens: a signed-out visitor is sent to sign-in, or in local mode to pairing on `/`
 * (the server still enforces it).
 */
export function Private({ children }: { children: ReactNode }) {
  const { state, mode } = useSession();
  if (state.status === 'signed-in') return children;
  if (state.status !== 'signed-out') return waiting(state.status);
  return <Navigate to={mode === 'local' ? '/' : '/sign-in'} replace />;
}

/**
 * Sign-in/up screens: none in local mode; a signed-in account goes straight to its home. An
 * account just created on the sign-up form goes on to its first-time setup instead.
 */
export function Public({ children }: { children: ReactNode }) {
  const { state, mode } = useSession();
  const { pathname } = useLocation();
  const [formShown, setFormShown] = useState(false);
  if (state.status === 'loading' || state.status === 'unreachable') return waiting(state.status);
  const away = state.status === 'signed-in' || mode === 'local';
  if (!away && !formShown) setFormShown(true);
  const created = formShown && pathname === '/sign-up';
  return away ? <Navigate to={created ? '/welcome' : '/'} replace /> : children;
}

/**
 * `/` is Home when signed in; otherwise the service description (UI-01), or in local mode the
 * pairing screen (DEC-31).
 */
export function Home() {
  const { state, mode } = useSession();
  if (state.status === 'loading' || state.status === 'unreachable') return waiting(state.status);
  if (state.status === 'signed-in')
    return (
      <>
        <HealthNotice />
        <XrHome />
      </>
    );
  return mode === 'local' ? <XrPair /> : <Landing />;
}
