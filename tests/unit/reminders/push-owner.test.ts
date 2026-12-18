import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// M49: a browser's reminders belong to the account that turned them on. Signing out forgets
// them on the server and in the browser; another account signing in here drops them.

const removed: string[] = [];
vi.mock('../../../src/web/capabilities/reminders/api.js', () => ({
  savePushSubscription: () => Promise.resolve(null),
  removePushSubscription: (endpoint: string) => Promise.resolve(void removed.push(endpoint)),
}));

const push = await import('../../../src/web/capabilities/reminders/browser-push.js');

function fakeBrowser() {
  const store = new Map<string, string>();
  const state = { subscribed: false };
  const subscription = {
    endpoint: 'https://fcm.googleapis.com/fcm/send/x',
    toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/x', keys: {} }),
    unsubscribe: () => Promise.resolve(!(state.subscribed = false)),
  };
  const pushManager = {
    getSubscription: () => Promise.resolve(state.subscribed ? subscription : null),
    subscribe: () => Promise.resolve(((state.subscribed = true), subscription)),
  };
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  });
  const registration = { pushManager };
  vi.stubGlobal('navigator', {
    serviceWorker: {
      ready: Promise.resolve(registration),
      getRegistration: () => Promise.resolve(registration),
    },
  });
  vi.stubGlobal('window', { PushManager: {}, Notification: {} });
  vi.stubGlobal('Notification', { requestPermission: () => Promise.resolve('granted') });
  vi.stubGlobal('atob', (text: string) => Buffer.from(text, 'base64').toString('binary'));
  return state;
}

describe("a browser's reminders (M49)", () => {
  let browser: { subscribed: boolean };
  beforeEach(() => {
    removed.length = 0;
    browser = fakeBrowser();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('stay when the same account signs in again', async () => {
    await push.enablePush('AAAA', 'account-a');
    await push.keepPushOnlyFor('account-a');
    expect(browser.subscribed).toBe(true);
  });

  it('are dropped when another account signs in here', async () => {
    await push.enablePush('AAAA', 'account-a');
    await push.keepPushOnlyFor('account-b');
    expect(browser.subscribed).toBe(false);
    expect(removed).toEqual([]);
  });

  it('are forgotten on the server and in the browser on sign-out', async () => {
    await push.enablePush('AAAA', 'account-a');
    await push.forgetPushHere();
    expect(browser.subscribed).toBe(false);
    expect(removed).toEqual(['https://fcm.googleapis.com/fcm/send/x']);
  });
});

describe('signing out where no service worker was ever registered (M49)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('never waits for one: the sign-out goes on', async () => {
    fakeBrowser();
    const never = new Promise<never>(() => undefined);
    const none = () => Promise.resolve(undefined);
    vi.stubGlobal('navigator', { serviceWorker: { ready: never, getRegistration: none } });
    const done = await Promise.race([
      push.forgetPushHere().then(() => 'done'),
      new Promise((resolve) => setTimeout(() => resolve('hung'), 200)),
    ]);
    expect(done).toBe('done');
  });
});
