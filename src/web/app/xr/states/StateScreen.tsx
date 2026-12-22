import { useNavigate } from 'react-router';
import { useSession } from '../../../capabilities/identity/session.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { EmptyState } from '../../../design-system/components/xr/core/Data.js';
import {
  Ban,
  CircleHelp,
  KeyRound,
  ServerCrash,
  WifiOff,
  type LucideIcon,
} from '../../../design-system/components/xr/core/icons.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { XrRoot } from '../XrRoot.js';

/**
 * The whole-page states (S-25) the server can actually cause. The prototype's «maintenance» is
 * left out: the server has no maintenance mode to announce.
 */
export type StateKind =
  'not-found' | 'access-ended' | 'session-expired' | 'offline' | 'unreachable';

type Action = 'home' | 'retry' | 'signin';

const SPECS: Record<StateKind, { icon: LucideIcon; action: Action }> = {
  'not-found': { icon: CircleHelp, action: 'home' },
  'access-ended': { icon: Ban, action: 'home' },
  'session-expired': { icon: KeyRound, action: 'signin' },
  offline: { icon: WifiOff, action: 'retry' },
  unreachable: { icon: ServerCrash, action: 'retry' },
};

/** What the one action does: the server's own retry when it did not answer, else a page move. */
function useAct(kind: StateKind): () => void {
  const navigate = useNavigate();
  const { retry } = useSession();
  const action = SPECS[kind].action;
  if (kind === 'unreachable') return retry;
  if (action === 'retry') return () => window.location.reload();
  return () => void navigate(action === 'signin' ? '/sign-in' : '/');
}

/** One sentence and one action for every state outside the normal flow (S-25). */
export function StateScreen({ kind }: { kind: StateKind }) {
  const { t } = useI18n();
  const act = useAct(kind);
  // Signed in, the shell around it already is the page's main region.
  const Region = useSession().state.status === 'signed-in' ? 'div' : 'main';
  const spec = SPECS[kind];
  const key = (part: 'title' | 'body'): MessageKey => `xr.state.${kind}.${part}`;
  return (
    <Region className="x-state">
      <EmptyState
        icon={spec.icon}
        title={t(key('title'))}
        body={t(key('body'))}
        action={
          <Button variant="primary" onClick={act}>
            {t(`xr.state.${spec.action}`)}
          </Button>
        }
      />
    </Region>
  );
}

/**
 * A route that failed to render (the new experience's RouteError, FR-23-009): never a blank
 * page; it says so, and offers to try again or go Home. It brings its own XR root, since a
 * route's error element replaces the element (and the root) that failed.
 */
export function XrRouteError() {
  const { t } = useI18n();
  const action = (
    <div className="x-actions">
      <Button variant="primary" onClick={() => window.location.assign('/')}>
        {t('xr.state.home')}
      </Button>
      <Button onClick={() => window.location.reload()}>{t('error.screen.reload')}</Button>
    </div>
  );
  return (
    <XrRoot>
      <main className="x-state">
        <EmptyState
          icon={ServerCrash}
          title={t('error.screen.title')}
          body={t('xr.state.error.body')}
          action={action}
        />
      </main>
    </XrRoot>
  );
}
