import { useCallback, useEffect, useState } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Badge, InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import { BellRing, Check } from '../../../design-system/components/xr/core/icons.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { useSession } from '../../identity/session.js';
import { fetchPushKey, sendTestPush } from '../api.js';
import { currentPush, disablePush, enablePush, pushSupported } from '../browser-push.js';

type Here = 'checking' | 'off' | 'on' | 'denied';

/** This browser's reminder state: the browser's permission, then its subscription (M44). */
async function readHere(): Promise<Here> {
  if (Notification.permission === 'denied') return 'denied';
  const subscription = await currentPush().catch(() => null);
  return subscription ? 'on' : 'off';
}

function useHere() {
  const [here, setHere] = useState<Here>('checking');
  const check = useCallback(() => void readHere().then(setHere), []);
  useEffect(check, [check]);
  return { here, setHere, check };
}

function Denied({ onCheck }: { onCheck(): void }) {
  const { t } = useI18n();
  return (
    <div className="x-form">
      <Badge tone="warning">{t('xr.goal.push.blocked')}</Badge>
      <p className="x-hint">{t('xr.goal.push.blocked.how')}</p>
      <Button size="compact" onClick={onCheck}>
        {t('xr.goal.push.recheck')}
      </Button>
    </div>
  );
}

/** Allowed here: a test reminder through the real push services, or stop on this browser. */
function Allowed({ onOff }: { onOff(): void }) {
  const { t } = useI18n();
  const [note, setNote] = useState<MessageKey | null>(null);
  const test = useAction(async () => {
    const { sent } = await sendTestPush();
    setNote(sent > 0 ? 'goal.push.tested' : 'goal.push.none');
  });
  const stop = useAction(async () => {
    await disablePush();
    onOff();
  });
  const error = test.error ?? stop.error;
  return (
    <div className="x-actions">
      <Badge tone="success">{t('xr.goal.push.allowed')}</Badge>
      <Button size="compact" icon={BellRing} disabled={test.busy} onClick={() => void test.run()}>
        {t('goal.push.test')}
      </Button>
      <Button size="compact" variant="quiet" disabled={stop.busy} onClick={() => void stop.run()}>
        {t('goal.push.off')}
      </Button>
      {note && (
        <InlineStatus tone="quiet" icon={Check}>
          {t(note)}
        </InlineStatus>
      )}
      {error && <InlineStatus tone="danger">{t(error)}</InlineStatus>}
    </div>
  );
}

/** Explain first; the browser's own prompt comes when the learner turns reminders on. */
function TurnOn({ publicKey, onDone }: { publicKey: string; onDone(here: Here): void }) {
  const { t } = useI18n();
  const { state } = useSession();
  const accountId = state.status === 'signed-in' ? state.account.id : '';
  const turnOn = useAction(async () => {
    onDone((await enablePush(publicKey, accountId)) === 'on' ? 'on' : 'denied');
  });
  return (
    <div className="x-form">
      <p className="x-hint">{t('xr.goal.push.about')}</p>
      <Button icon={BellRing} disabled={turnOn.busy} onClick={() => void turnOn.run()}>
        {t('xr.goal.push.on')}
      </Button>
      {turnOn.error && <InlineStatus tone="danger">{t(turnOn.error)}</InlineStatus>}
    </div>
  );
}

function PushHere({ publicKey }: { publicKey: string }) {
  const { here, setHere, check } = useHere();
  if (here === 'checking') return null;
  if (here === 'denied') return <Denied onCheck={check} />;
  if (here === 'on') return <Allowed onOff={() => setHere('off')} />;
  return <TurnOn publicKey={publicKey} onDone={setHere} />;
}

/**
 * Reminders on this browser (M44, BE-27): real Web Push, only where this browser and server can
 * send them. Signing out or another account signing in here stops them (M49, in the session).
 */
export function PushPermission() {
  const { t } = useI18n();
  const { state } = useQuery(fetchPushKey);
  if (state.status === 'loading') return null;
  const publicKey = state.status === 'ready' ? state.data.publicKey : null;
  if (!pushSupported() || !publicKey) return <p className="x-hint">{t('goal.push.unavailable')}</p>;
  return <PushHere publicKey={publicKey} />;
}
