import type { PushSubscriptionRequest } from '../../../../contracts/reminders.js';
import { AppError } from '../../../platform/errors/index.js';
import type { Actor } from '../../identity/index.js';
import { isPushService } from '../domain/push-services.js';
import type { ReminderDeps } from './deps.js';
import { pushToAccount } from './goals.js';

const unavailable = () => new AppError('validation_failed', { push: 'push_unavailable' });

/** Saves this browser for reminders; only a known browser push service is accepted. */
export async function subscribe(deps: ReminderDeps, actor: Actor, body: PushSubscriptionRequest) {
  if (deps.publicKey === null) throw unavailable();
  if (!isPushService(body.endpoint))
    throw new AppError('validation_failed', { endpoint: 'push_service' });
  await deps.pushes.subscribe({
    id: deps.newId(),
    ownerId: actor.accountId,
    endpoint: body.endpoint,
    p256dh: body.keys.p256dh,
    auth: body.keys.auth,
    now: deps.clock.now(),
  });
}

/** Stops reminders on one browser; another account's browser is never touched. */
export async function unsubscribe(deps: ReminderDeps, actor: Actor, endpoint: string) {
  await deps.pushes.unsubscribe(actor.accountId, endpoint);
}

/** A test reminder to the account's own browsers: how many push services took it. */
export async function testPush(deps: ReminderDeps, actor: Actor) {
  if (deps.publicKey === null) throw unavailable();
  return { sent: await pushToAccount(deps, actor.accountId) };
}
