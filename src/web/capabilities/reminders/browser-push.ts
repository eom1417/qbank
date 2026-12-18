import { removePushSubscription, savePushSubscription } from './api.js';

/** Whether this browser can take reminders: a service worker, Push and notifications. */
export const pushSupported = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const registration = () => navigator.serviceWorker.ready;

/** This browser's subscription, when it has one. */
export async function currentPush() {
  if (!pushSupported()) return null;
  return (await registration()).pushManager.getSubscription();
}

const keyBytes = (base64url: string) => {
  const text = atob(base64url.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(text, (char) => char.charCodeAt(0));
};

/** Asks for permission, subscribes with the server's key and saves the subscription. */
export async function enablePush(publicKey: string): Promise<'on' | 'denied'> {
  if ((await Notification.requestPermission()) !== 'granted') return 'denied';
  const subscription = await (
    await registration()
  ).pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
  await savePushSubscription(subscription.toJSON());
  return 'on';
}

/** Stops reminders here: the server forgets this browser, then the browser unsubscribes. */
export async function disablePush() {
  const subscription = await currentPush();
  if (!subscription) return;
  await removePushSubscription(subscription.endpoint);
  await subscription.unsubscribe();
}
