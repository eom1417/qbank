import { describe, expect, it } from 'vitest';
import { isPushService } from '../../../src/server/capabilities/reminders/domain/push-services.js';

// M44 (DEC-52): only the browsers' push services may receive a reminder (no request forgery).

describe('push endpoints', () => {
  it('accepts the browsers push services over https', () => {
    expect(isPushService('https://fcm.googleapis.com/fcm/send/abc')).toBe(true);
    expect(isPushService('https://updates.push.services.mozilla.com/wpush/v2/x')).toBe(true);
    expect(isPushService('https://web.push.apple.com/QW')).toBe(true);
    expect(isPushService('https://wns2-par02p.notify.windows.com/w/?token=1')).toBe(true);
  });

  it('refuses any other address, plain http, ports, credentials and look-alikes', () => {
    expect(isPushService('http://fcm.googleapis.com/fcm/send/abc')).toBe(false);
    expect(isPushService('https://127.0.0.1/fcm')).toBe(false);
    expect(isPushService('https://fcm.googleapis.com:8443/x')).toBe(false);
    expect(isPushService('https://user:pw@fcm.googleapis.com/x')).toBe(false);
    expect(isPushService('https://fcm.googleapis.com.evil.test/x')).toBe(false);
    expect(isPushService('https://evilnotify.windows.com/x')).toBe(false);
    expect(isPushService('not a url')).toBe(false);
  });
});
