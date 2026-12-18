import { removePushSubscription, savePushSubscription } from './api.js';

/** Whether this browser can take reminders: a service worker, Push and notifications. */
export const pushSupported = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const registration = () => navigator.serviceWorker.ready;

/**
 * This browser's subscription, when it has one. Reads the registration without waiting for
 * one: where no service worker was ever registered, `ready` never settles (M49).
 */
export async function currentPush() {
  if (!pushSupported()) return null;
  const found = await navigator.serviceWorker.getRegistration();
  return found ? found.pushManager.getSubscription() : null;
}

const keyBytes = (base64url: string) => {
  const text = atob(base64url.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(text, (char) => char.charCodeAt(0));
};

/** The account this browser's reminders belong to (M49): another account never gets them. */
const OWNER_KEY = 'qbank.push.owner';

/**
 * Asks for permission, subscribes with the server's key and saves the subscription, noting
 * whose it is.
 */
export async function enablePush(publicKey: string, accountId: string): Promise<'on' | 'denied'> {
  if ((await Notification.requestPermission()) !== 'granted') return 'denied';
  const subscription = await (
    await registration()
  ).pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
  await savePushSubscription(subscription.toJSON());
  localStorage.setItem(OWNER_KEY, accountId);
  return 'on';
}

/** Stops reminders here: the server forgets this browser, then the browser unsubscribes. */
export async function disablePush() {
  const subscription = await currentPush();
  if (!subscription) return;
  await removePushSubscription(subscription.endpoint);
  await subscription.unsubscribe();
  localStorage.removeItem(OWNER_KEY);
}

/**
 * Before signing out (M49): the server forgets this browser and the browser unsubscribes, so
 * the next person here gets none of this account's reminders. Never stops the sign-out.
 */
export async function forgetPushHere() {
  await disablePush().catch(() => undefined);
}

/**
 * After signing in (M49): a subscription another account made here is dropped in the browser
 * (its push service then reports it gone, and the server forgets it). Never stops the sign-in.
 */
export async function keepPushOnlyFor(accountId: string) {
  const owner = localStorage.getItem(OWNER_KEY);
  if (owner === null || owner === accountId) return;
  localStorage.removeItem(OWNER_KEY);
  await (await currentPush().catch(() => null))?.unsubscribe().catch(() => undefined);
}
