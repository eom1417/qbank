import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadVapidKeys } from '../../src/server/capabilities/reminders/index.js';
import { bankWith } from '../support/channels.js';
import { registeredBrowser } from '../support/client.js';
import { useReviewSuite } from '../support/questions.js';
import { answer, startTutor } from '../support/study.js';

// M44 (DEC-52): a weekly goal of answered questions per account, and an empty Web Push to the
// account's own browsers once a week, after Thursday 15:00 UTC, while the goal is not met.

const MONDAY = new Date('2026-12-14T09:00:00Z');
const THURSDAY_LATE = new Date('2026-12-17T16:00:00Z');
const NEXT_THURSDAY = new Date('2026-12-24T16:00:00Z');
let now = MONDAY;
const pushed: string[] = [];
const gone = new Set<string>();
const send = async (endpoint: string) => {
  pushed.push(endpoint);
  return gone.has(endpoint) ? ('gone' as const) : ('sent' as const);
};
const vapid = loadVapidKeys(mkdtempSync(join(tmpdir(), 'vapid-')));
const suite = useReviewSuite({ clock: { now: () => now }, push: { vapid, send } });
const app = () => suite.app();
const remind = () => app().reminders.remindDue();
const endpoint = (name: string) => `https://fcm.googleapis.com/fcm/send/${name}`;
const KEYS = { p256dh: 'BPublicKeyOfTheBrowser', auth: 'secret-of-the-browser' };

describe('a weekly goal (M44)', () => {
  it('counts the questions answered this week, for the account only', async () => {
    now = MONDAY;
    const { owner, bankId } = await bankWith(suite, 2);
    expect((await owner.get('/api/goals/weekly')).json()).toEqual({
      questions: 0,
      done: 0,
      weekStart: '2026-12-14T00:00:00.000Z',
      ...{ bankIds: [], days: [], times: [], timeZone: 'UTC' },
    });
    expect((await owner.put('/api/goals/weekly', { questions: 5 })).json().questions).toBe(5);
    const sessionId = await startTutor(owner, bankId, 2);
    await answer(owner, sessionId, 0, ['B']);
    expect((await owner.get('/api/goals/weekly')).json()).toMatchObject({ questions: 5, done: 1 });
    const { browser: other } = await registeredBrowser(app());
    expect((await other.get('/api/goals/weekly')).json()).toMatchObject({ questions: 0, done: 0 });
  });

  it('counts a question answered twice this week once (GOL-01, DF-25)', async () => {
    now = MONDAY;
    const { owner, bankId } = await bankWith(suite, 2);
    for (let round = 0; round < 2; round++) {
      const sessionId = await startTutor(owner, bankId, 2);
      await answer(owner, sessionId, 0, ['B']);
      await answer(owner, sessionId, 1, ['A']);
    }
    expect((await owner.get('/api/goals/weekly')).json()).toMatchObject({ done: 2 });
  });

  it('refuses a goal out of range, and a stranger', async () => {
    const { browser } = await registeredBrowser(app());
    expect((await browser.put('/api/goals/weekly', { questions: 2001 })).statusCode).toBe(400);
    expect((await browser.put('/api/goals/weekly', { questions: -1 })).statusCode).toBe(400);
    expect((await app().inject({ method: 'GET', url: '/api/goals/weekly' })).statusCode).toBe(401);
  });
});

describe('Web Push reminders (M44)', () => {
  it('saves only a browser push service, and gives the public key', async () => {
    const { browser } = await registeredBrowser(app());
    expect((await browser.get('/api/push/key')).json()).toEqual({ publicKey: vapid.publicKey });
    const inner = { endpoint: 'https://10.0.0.5/push', keys: KEYS };
    expect((await browser.post('/api/push/subscriptions', inner)).statusCode).toBe(400);
    const plain = { endpoint: 'http://fcm.googleapis.com/x', keys: KEYS };
    expect((await browser.post('/api/push/subscriptions', plain)).statusCode).toBe(400);
    const real = { endpoint: endpoint('key-check'), keys: KEYS };
    expect((await browser.post('/api/push/subscriptions', real)).statusCode).toBe(204);
  });
});

describe('the weekly reminder (M44)', () => {
  it('reminds once a week after Thursday 15:00 UTC while the goal is not met', async () => {
    now = MONDAY;
    pushed.length = 0;
    const { browser } = await registeredBrowser(app());
    await browser.put('/api/goals/weekly', { questions: 10 });
    await browser.post('/api/push/subscriptions', { endpoint: endpoint('behind'), keys: KEYS });
    await remind();
    expect(pushed).not.toContain(endpoint('behind'));
    now = THURSDAY_LATE;
    await remind();
    await remind();
    expect(pushed.filter((sent) => sent === endpoint('behind'))).toHaveLength(1);
    now = NEXT_THURSDAY;
    await remind();
    expect(pushed.filter((sent) => sent === endpoint('behind'))).toHaveLength(2);
  });

  it('does not remind an account that met its goal, nor one without a goal', async () => {
    now = MONDAY;
    pushed.length = 0;
    const { owner, bankId } = await bankWith(suite, 1);
    await owner.put('/api/goals/weekly', { questions: 1 });
    await owner.post('/api/push/subscriptions', { endpoint: endpoint('met'), keys: KEYS });
    await answer(owner, await startTutor(owner, bankId, 1), 0, ['B']);
    const { browser: noGoal } = await registeredBrowser(app());
    await noGoal.post('/api/push/subscriptions', { endpoint: endpoint('no-goal'), keys: KEYS });
    now = THURSDAY_LATE;
    await remind();
    expect(pushed).not.toContain(endpoint('met'));
    expect(pushed).not.toContain(endpoint('no-goal'));
  });
});

describe('a reminded browser (M44)', () => {
  it('forgets a browser its push service calls gone; another account cannot unsubscribe it', async () => {
    now = MONDAY;
    const { browser } = await registeredBrowser(app());
    const { browser: other } = await registeredBrowser(app());
    await browser.put('/api/goals/weekly', { questions: 3 });
    await browser.post('/api/push/subscriptions', { endpoint: endpoint('kept'), keys: KEYS });
    await browser.post('/api/push/subscriptions', { endpoint: endpoint('lost'), keys: KEYS });
    await other.post('/api/push/unsubscribe', { endpoint: endpoint('kept') });
    gone.add(endpoint('lost'));
    expect((await browser.post('/api/push/test')).json()).toEqual({ sent: 1 });
    const left = await suite.app
      .db()
      .selectFrom('push_subscription')
      .select('endpoint')
      .where('endpoint', 'in', [endpoint('kept'), endpoint('lost')])
      .execute();
    expect(left.map((row) => row.endpoint)).toEqual([endpoint('kept')]);
    await browser.post('/api/push/unsubscribe', { endpoint: endpoint('kept') });
    expect((await browser.post('/api/push/test')).json()).toEqual({ sent: 0 });
  });
});
