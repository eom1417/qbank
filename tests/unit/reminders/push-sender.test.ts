import { createPrivateKey, createPublicKey, verify } from 'node:crypto';
import { mkdtempSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  createPushSender,
  vapidToken,
} from '../../../src/server/capabilities/reminders/adapters/push-sender.js';
import { loadVapidKeys } from '../../../src/server/capabilities/reminders/adapters/vapid-keys.js';

const keys = loadVapidKeys(mkdtempSync(join(tmpdir(), 'vapid-')));
const NOW = new Date('2026-12-17T10:00:00Z');
const ENDPOINT = 'https://fcm.googleapis.com/fcm/send/abc';

function recordingFetch(status: number) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetch = async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return new Response(null, { status });
  };
  return { calls, fetch: fetch as typeof globalThis.fetch };
}

describe('the VAPID keys (M44)', () => {
  it('are made once, readable by the owner only, and the same on the next start', () => {
    const dir = mkdtempSync(join(tmpdir(), 'vapid-'));
    const first = loadVapidKeys(dir);
    expect(statSync(join(dir, 'vapid.json')).mode & 0o777).toBe(0o600);
    expect(loadVapidKeys(dir).publicKey).toBe(first.publicKey);
    expect(Buffer.from(first.publicKey, 'base64url')).toHaveLength(65);
  });
});

describe('the VAPID token (RFC 8292)', () => {
  it('is signed with the private key and names the push service and the operator', () => {
    const token = vapidToken(keys, 'https://fcm.googleapis.com', 'mailto:op@example.com', NOW);
    const [header, claims, signature] = token.split('.') as [string, string, string];
    const publicKey = createPublicKey(createPrivateKey({ key: keys.privateJwk, format: 'jwk' }));
    const valid = verify(
      'sha256',
      Buffer.from(`${header}.${claims}`),
      { key: publicKey, dsaEncoding: 'ieee-p1363' },
      Buffer.from(signature, 'base64url'),
    );
    expect(valid).toBe(true);
    const body = JSON.parse(Buffer.from(claims, 'base64url').toString()) as Record<string, unknown>;
    expect(body).toEqual({
      aud: 'https://fcm.googleapis.com',
      exp: NOW.getTime() / 1000 + 12 * 60 * 60,
      sub: 'mailto:op@example.com',
    });
  });
});

describe('sending a reminder', () => {
  const sender = (status: number) => {
    const recorded = recordingFetch(status);
    const send = createPushSender({
      keys,
      subject: 'mailto:op@example.com',
      now: () => NOW,
      fetch: recorded.fetch,
    });
    return { send, calls: recorded.calls };
  };

  it('posts an empty push with the VAPID authorization', async () => {
    const { send, calls } = sender(201);
    expect(await send(ENDPOINT)).toBe('sent');
    const headers = calls[0]?.init.headers as Record<string, string>;
    expect(calls[0]?.init.body).toBeUndefined();
    expect(headers.authorization).toMatch(
      new RegExp(`^vapid t=[\\w-]+\\.[\\w-]+\\.[\\w-]+, k=${keys.publicKey}$`),
    );
    expect(calls[0]?.init.redirect).toBe('manual');
  });

  it('reports a browser gone (404/410) and a refusal as failed', async () => {
    expect(await sender(410).send(ENDPOINT)).toBe('gone');
    expect(await sender(404).send(ENDPOINT)).toBe('gone');
    expect(await sender(429).send(ENDPOINT)).toBe('failed');
  });

  it('never calls an address that is not a browser push service', async () => {
    const { send, calls } = sender(201);
    expect(await send('https://169.254.169.254/latest')).toBe('gone');
    expect(await send('http://fcm.googleapis.com/x')).toBe('gone');
    expect(calls).toHaveLength(0);
  });

  it('counts a network error as failed', async () => {
    const send = createPushSender({
      keys,
      subject: 'mailto:op@example.com',
      now: () => NOW,
      fetch: (async () => {
        throw new Error('offline');
      }) as typeof fetch,
    });
    expect(await send(ENDPOINT)).toBe('failed');
  });
});
