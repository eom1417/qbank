import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadVapidKeys } from '../../src/server/capabilities/reminders/index.js';
import { bankWith } from '../support/channels.js';
import { registeredBrowser } from '../support/client.js';
import { useReviewSuite } from '../support/questions.js';
import { answer, startTutor } from '../support/study.js';

// M51 (§26): a goal counts only its chosen banks, and reminds at the learner's own one or two
// times, on the chosen days, in their time zone, each reminder once however often it is checked.

const THURSDAY = new Date('2026-12-17T04:35:00Z');
const FRIDAY_MORNING = new Date('2026-12-18T04:35:00Z'); // 07:35 in Riyadh (UTC+3)
let now = THURSDAY;
const pushed: string[] = [];
const send = async (endpoint: string) => {
  pushed.push(endpoint);
  return 'sent' as const;
};
const vapid = loadVapidKeys(mkdtempSync(join(tmpdir(), 'vapid-')));
const suite = useReviewSuite({ clock: { now: () => now }, push: { vapid, send } });
const remind = () => suite.app().reminders.remindDue();
const ENDPOINT = 'https://fcm.googleapis.com/fcm/send/scheduled';
const KEYS = { p256dh: 'BPublicKeyOfTheBrowser', auth: 'secret-of-the-browser' };
const at = (iso: string) => {
  now = new Date(iso);
};
const sentTimes = () => pushed.filter((sent) => sent === ENDPOINT).length;

describe('a goal with a scope (M51)', () => {
  it('counts only the chosen banks, and refuses a bank of another account', async () => {
    now = THURSDAY;
    const { owner, bankId } = await bankWith(suite, 2);
    const other = (await owner.post('/api/banks', { name: 'Other' })).json().id as string;
    const goal = { questions: 5, bankIds: [other] };
    expect((await owner.put('/api/goals/weekly', goal)).json()).toMatchObject({ bankIds: [other] });
    await answer(owner, await startTutor(owner, bankId, 1), 0, ['B']);
    expect((await owner.get('/api/goals/weekly')).json()).toMatchObject({ done: 0 });
    await owner.put('/api/goals/weekly', { questions: 5, bankIds: [] });
    expect((await owner.get('/api/goals/weekly')).json()).toMatchObject({ done: 1 });
    const stranger = await bankWith(suite, 1);
    const theirs = { questions: 5, bankIds: [stranger.bankId] };
    expect((await owner.put('/api/goals/weekly', theirs)).statusCode).toBe(404);
  });

  it('refuses a third time, an unknown time zone and a malformed time', async () => {
    const { browser } = await registeredBrowser(suite.app());
    const put = (body: object) => browser.put('/api/goals/weekly', { questions: 3, ...body });
    expect((await put({ times: ['07:00', '12:00', '19:00'] })).statusCode).toBe(400);
    expect((await put({ timeZone: 'Mars/Olympus' })).statusCode).toBe(400);
    expect((await put({ times: ['7:5'] })).statusCode).toBe(400);
    expect((await put({ days: [0] })).statusCode).toBe(400);
  });
});

describe('daily reminders at the learner’s times (M51)', () => {
  it('reminds at each chosen time on chosen days, in the learner’s zone, once each', async () => {
    at('2026-12-16T00:00:00Z');
    pushed.length = 0;
    const { browser } = await registeredBrowser(suite.app());
    const schedule = { days: [5], times: ['19:00', '07:30'], timeZone: 'Asia/Riyadh' };
    const saved = await browser.put('/api/goals/weekly', { questions: 10, ...schedule });
    expect(saved.json()).toMatchObject({ times: ['07:30', '19:00'], days: [5] });
    await browser.post('/api/push/subscriptions', { endpoint: ENDPOINT, keys: KEYS });
    now = THURSDAY; // 07:35 in Riyadh, but not a chosen day
    await remind();
    expect(sentTimes()).toBe(0);
    now = FRIDAY_MORNING;
    await Promise.all([remind(), remind()]);
    await remind();
    expect(sentTimes()).toBe(1);
    at('2026-12-18T07:00:00Z'); // 10:00: the morning slot is past its window, the evening ahead
    await remind();
    expect(sentTimes()).toBe(1);
    at('2026-12-18T16:05:00Z'); // 19:05
    await remind();
    await remind();
    expect(sentTimes()).toBe(2);
  });
});
