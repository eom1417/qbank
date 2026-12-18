import { createPrivateKey, sign } from 'node:crypto';
import { isPushService } from '../domain/push-services.js';
import type { VapidKeys } from './vapid-keys.js';

/** What became of one reminder: delivered to the push service, the browser gone, or not now. */
export type PushOutcome = 'sent' | 'gone' | 'failed';

export type SendPush = (endpoint: string) => Promise<PushOutcome>;

const TOKEN_SECONDS = 12 * 60 * 60;
const b64 = (value: string | Buffer) => Buffer.from(value).toString('base64url');

/** The signed VAPID token for one push service (RFC 8292 §2): ES256, valid 12 hours. */
export function vapidToken(keys: VapidKeys, audience: string, subject: string, now: Date) {
  const header = b64(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const exp = Math.floor(now.getTime() / 1000) + TOKEN_SECONDS;
  const claims = b64(JSON.stringify({ aud: audience, exp, sub: subject }));
  const key = createPrivateKey({ key: keys.privateJwk, format: 'jwk' });
  const signature = sign('sha256', Buffer.from(`${header}.${claims}`), {
    key,
    dsaEncoding: 'ieee-p1363',
  });
  return `${header}.${claims}.${b64(signature)}`;
}

const outcomeOf = (status: number): PushOutcome =>
  status === 404 || status === 410 ? 'gone' : status >= 200 && status < 300 ? 'sent' : 'failed';

interface SenderSettings {
  keys: VapidKeys;
  /** Who runs this server, for the push service (a mailto: or https: address). */
  subject: string;
  now: () => Date;
  fetch?: typeof fetch;
}

/**
 * Sends an empty push (no payload, so nothing of the account's study leaves the server; the
 * service worker reads the goal itself) and only to a known browser push service.
 */
export function createPushSender(settings: SenderSettings): SendPush {
  const send = settings.fetch ?? fetch;
  return async (endpoint) => {
    if (!isPushService(endpoint)) return 'gone';
    const audience = new URL(endpoint).origin;
    const token = vapidToken(settings.keys, audience, settings.subject, settings.now());
    try {
      const response = await send(endpoint, {
        method: 'POST',
        redirect: 'manual',
        signal: AbortSignal.timeout(10_000),
        headers: {
          authorization: `vapid t=${token}, k=${settings.keys.publicKey}`,
          ttl: '86400',
          urgency: 'normal',
          'content-length': '0',
        },
      });
      return outcomeOf(response.status);
    } catch {
      return 'failed';
    }
  };
}
