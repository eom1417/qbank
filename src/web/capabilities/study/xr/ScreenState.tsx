import { useNavigate } from 'react-router';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { EmptyState } from '../../../design-system/components/xr/core/Data.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import {
  CircleHelp,
  TriangleExclamationPoint,
} from '../../../design-system/components/xr/core/icons.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';

/** A page whose data is on its way: an empty, busy frame (no invented figures meanwhile). */
export const Waiting = () => <div aria-busy="true" />;

/**
 * Not found (S-25): what the server would not show, or a refusal in its own words, with the
 * way home.
 */
export function Missing({ error }: { error?: MessageKey }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  return (
    <main className="x-state">
      <EmptyState
        icon={CircleHelp}
        title={t(error ?? 'xr.state.notFound')}
        body={error ? undefined : t('xr.state.notFound.about')}
        action={
          <Button variant="primary" onClick={() => void navigate('/')}>
            {t('xr.state.home')}
          </Button>
        }
      />
    </main>
  );
}

/** An action the server refused or could not do, in its own words; nothing when none. */
export function ActionError({ error }: { error: MessageKey | null }) {
  const { t } = useI18n();
  if (!error) return null;
  return (
    <Callout icon={TriangleExclamationPoint} tone="warning">
      {t(error)}
    </Callout>
  );
}
