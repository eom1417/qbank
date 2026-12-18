import { describe, expect, it } from 'vitest';
import { registeredBrowser, type createClient } from '../support/client.js';
import { acceptInvite, invitedLearner } from '../support/invites.js';
import { useReviewSuite } from '../support/questions.js';
import { answer, itemAt, startTutor } from '../support/study.js';

// M45–M46 (DEC-53): an owner's round over a bank, for them and the people they invited. Each
// week one shared review set (Tutor), each month one assessment (a timed exam), the same for
// every member, one session each per period. The week's results are counts, never names, and
// only after one's own session; the month's are one's own only.

type Browser = ReturnType<typeof createClient>;
let now = new Date('2026-12-15T10:00:00Z');
const suite = useReviewSuite({ clock: { now: () => now } });

async function roundWithLearner(size = 3, count = 4) {
  const world = await invitedLearner(suite, { count });
  await acceptInvite(world.learner, world.inviteId, world.code);
  const created = await world.owner.post('/api/study/rounds', {
    name: 'Cardio circle',
    bankIds: [world.bankId],
    weeklySize: size,
    monthlySize: 2,
    monthlyMinutes: 30,
  });
  expect(created.statusCode).toBe(201);
  return { ...world, roundId: created.json().id as string };
}

async function secondLearner(owner: Browser, bankId: string) {
  const { browser, payload } = await registeredBrowser(suite.app());
  const sent = await owner.post('/api/study/invites', { email: payload.email, bankIds: [bankId] });
  await acceptInvite(browser, sent.json().id as string, sent.json().code as string);
  return browser;
}

const start = (browser: Browser, roundId: string, kind: 'weekly' | 'monthly') =>
  browser.post(`/api/study/rounds/${roundId}/start`, { kind });

async function answerAll(browser: Browser, sessionId: string, total: number, chosen = 'B') {
  for (let position = 0; position < total; position += 1)
    await answer(browser, sessionId, position, [chosen]);
  await browser.post(`/api/study/sessions/${sessionId}/finish`, {});
}

const stemsOf = async (browser: Browser, sessionId: string, total: number) =>
  Promise.all(
    Array.from(
      { length: total },
      async (_, position) =>
        (await browser.get(`/api/study/sessions/${sessionId}/items/${position}`)).json().stem,
    ),
  );

describe('a weekly shared review (M45)', () => {
  it('gives every member the same questions, one session each this week', async () => {
    const { owner, learner, roundId } = await roundWithLearner();
    const mine = (await start(owner, roundId, 'weekly')).json();
    const theirs = (await start(learner, roundId, 'weekly')).json();
    expect(mine.total).toBe(3);
    expect(theirs.id).not.toBe(mine.id);
    expect(await stemsOf(learner, theirs.id, 3)).toEqual(await stemsOf(owner, mine.id, 3));
    expect((await start(learner, roundId, 'weekly')).json().id).toBe(theirs.id);
    const listed = (await learner.get('/api/study/rounds')).json().rounds;
    expect(listed).toMatchObject([{ id: roundId, mine: false, weekly: { sessionId: theirs.id } }]);
  });

  it('shows counts only after one finished, and only once three members answered', async () => {
    const { owner, learner, bankId, roundId } = await roundWithLearner(2);
    const review = (browser: Browser) => browser.get(`/api/study/rounds/${roundId}/weekly`);
    const mine = (await start(owner, roundId, 'weekly')).json();
    expect((await review(owner)).json().shown).toBe('finish_first');
    await answerAll(owner, mine.id, 2);
    expect((await review(owner)).json().shown).toBe('too_few');
    const theirs = (await start(learner, roundId, 'weekly')).json();
    await answerAll(learner, theirs.id, 2, 'A');
    expect((await review(learner)).json().shown).toBe('too_few');
    const third = await secondLearner(owner, bankId);
    await answerAll(third, (await start(third, roundId, 'weekly')).json().id, 2, 'A');
    const shown = (await review(learner)).json();
    expect(shown).toMatchObject({ shown: 'shown', participants: 3 });
    expect(shown.questions).toHaveLength(2);
    expect(shown.questions[0]).toMatchObject({ answered: 3, correct: 1, mineCorrect: false });
    expect(JSON.stringify(shown)).not.toContain('@');
  });

  it('draws a new set next week', async () => {
    const { owner, roundId } = await roundWithLearner();
    const first = (await start(owner, roundId, 'weekly')).json().id as string;
    now = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    expect((await start(owner, roundId, 'weekly')).json().id).not.toBe(first);
  });
});

describe('a monthly assessment (M46)', () => {
  it('is a timed exam, and each member sees only their own months', async () => {
    const { owner, learner, roundId } = await roundWithLearner();
    const exam = (await start(learner, roundId, 'monthly')).json();
    expect(exam).toMatchObject({ mode: 'exam', timing: 'total', timingSeconds: 1800, total: 2 });
    const at = `/api/study/sessions/${exam.id}`;
    await learner.post(`${at}/items/0/open`, {});
    await learner.put(`${at}/items/0/choice`, { chosen: ['B'] });
    await learner.post(`${at}/submit`, { confirm: true });
    const month = (await learner.get(`/api/study/rounds/${roundId}/monthly`)).json();
    expect(month.months).toEqual([{ month: month.month, finished: true, correct: 1, total: 2 }]);
    expect((await owner.get(`/api/study/rounds/${roundId}/monthly`)).json().months).toEqual([]);
  });
});

describe('who may take part', () => {
  it('refuses a stranger, a withdrawn learner and a round the owner ended', async () => {
    const { owner, learner, inviteId, roundId } = await roundWithLearner();
    const { browser: stranger } = await registeredBrowser(suite.app());
    expect((await start(stranger, roundId, 'weekly')).statusCode).toBe(404);
    expect((await stranger.get('/api/study/rounds')).json().rounds).toEqual([]);
    expect((await learner.post(`/api/study/rounds/${roundId}/archive`, {})).statusCode).toBe(404);
    await owner.post(`/api/study/invites/${inviteId}/revoke`, {});
    expect((await start(learner, roundId, 'weekly')).statusCode).toBe(404);
    expect((await owner.post(`/api/study/rounds/${roundId}/archive`, {})).statusCode).toBe(204);
    expect((await start(owner, roundId, 'weekly')).statusCode).toBe(404);
  });

  it('refuses a round over banks that are not the owner’s', async () => {
    const { bankId } = await roundWithLearner();
    const { browser: other } = await registeredBrowser(suite.app());
    const body = { name: 'Not mine', bankIds: [bankId] };
    expect((await other.post('/api/study/rounds', body)).statusCode).toBe(404);
  });
});

describe('a weekly review keeps each member’s answers private (M45)', () => {
  it('hides a question that fewer than three members answered', async () => {
    const { owner, learner, bankId, roundId } = await roundWithLearner(2);
    await answerAll(owner, (await start(owner, roundId, 'weekly')).json().id, 2);
    await answerAll(learner, (await start(learner, roundId, 'weekly')).json().id, 2, 'A');
    const third = await secondLearner(owner, bankId);
    const theirs = (await start(third, roundId, 'weekly')).json().id as string;
    await answer(third, theirs, 0, ['A']);
    await third.post(`/api/study/sessions/${theirs}/finish`, {});
    const shown = (await third.get(`/api/study/rounds/${roundId}/weekly`)).json();
    expect(shown.shown).toBe('shown');
    expect(shown.questions).toHaveLength(1);
  });
});

const choose = (browser: Browser, roundId: string, choices: object) =>
  browser.put(`/api/study/rounds/${roundId}/me`, choices);

const questionIdsOf = async (browser: Browser, sessionId: string, total: number) =>
  Promise.all(
    Array.from(
      { length: total },
      async (_, position) => (await itemAt(browser, sessionId, position)).json().questionId,
    ),
  );

async function submitMonthly(browser: Browser, roundId: string) {
  const exam = (await start(browser, roundId, 'monthly')).json();
  const at = `/api/study/sessions/${exam.id}`;
  await browser.post(`${at}/items/0/open`, {});
  await browser.put(`${at}/items/0/choice`, { chosen: ['B'] });
  await browser.post(`${at}/submit`, { confirm: true });
}

describe('members’ own choices in a round (M51)', () => {
  it('starts with both choices off and keeps what the member sets', async () => {
    const { learner, roundId } = await roundWithLearner();
    const mine = (browser: Browser) => browser.get(`/api/study/rounds/${roundId}/me`);
    expect((await mine(learner)).json()).toEqual({ shareFlags: false, compare: false });
    expect((await choose(learner, roundId, { compare: true })).json()).toEqual({
      shareFlags: false,
      compare: true,
    });
    await choose(learner, roundId, { shareFlags: true });
    expect((await mine(learner)).json()).toEqual({ shareFlags: true, compare: true });
    expect((await choose(learner, roundId, { compare: 'yes' })).statusCode).toBe(400);
  });

  it('puts a sharing member’s flagged question into the next weekly set, without who', async () => {
    const { owner, learner, bankId, roundId } = await roundWithLearner(2, 8);
    await choose(learner, roundId, { shareFlags: true });
    const scope = { bankIds: [bankId] };
    const body = { scope, kind: 'random', size: 3, mode: 'exam', timing: { kind: 'none' } };
    const exam = (await learner.post('/api/study/sessions', body)).json().id as string;
    await learner.put(`/api/study/sessions/${exam}/items/1/flag`, { flagged: true });
    const [, flagged] = await questionIdsOf(learner, exam, 2);
    const weekly = (await start(owner, roundId, 'weekly')).json();
    expect(await questionIdsOf(owner, weekly.id, 2)).toContain(flagged);
    const shown = await owner.get(`/api/study/rounds/${roundId}/weekly`);
    expect(JSON.stringify(shown.json())).not.toContain('flag');
  });

  it('shows two members the weekly counts only when both consent', async () => {
    const { owner, learner, roundId } = await roundWithLearner(2);
    const review = async (browser: Browser) =>
      (await browser.get(`/api/study/rounds/${roundId}/weekly`)).json();
    await choose(learner, roundId, { compare: true });
    await answerAll(owner, (await start(owner, roundId, 'weekly')).json().id, 2);
    await answerAll(learner, (await start(learner, roundId, 'weekly')).json().id, 2, 'A');
    expect((await review(learner)).shown).toBe('too_few');
    await choose(owner, roundId, { compare: true });
    const shown = await review(learner);
    expect(shown).toMatchObject({ shown: 'shown', participants: 2 });
    expect(shown.questions[0]).toMatchObject({ answered: 2, correct: 1, mineCorrect: false });
    await choose(owner, roundId, { compare: false });
    expect((await review(owner)).shown).toBe('too_few');
  });
});

describe('a formal monthly assessment (M51)', () => {
  it('draws questions no member has answered yet', async () => {
    const { owner, learner, bankId, roundId } = await roundWithLearner();
    const tutor = await startTutor(learner, bankId, 2);
    await answerAll(learner, tutor, 2);
    const answered = await questionIdsOf(learner, tutor, 2);
    const exam = (await start(owner, roundId, 'monthly')).json();
    const drawn = await questionIdsOf(owner, exam.id, 2);
    expect(drawn.filter((id) => answered.includes(id))).toEqual([]);
  });

  it('compares scores only among members who submitted and consented, never names', async () => {
    const { owner, learner, inviteId, roundId } = await roundWithLearner();
    const compare = (browser: Browser) =>
      browser.get(`/api/study/rounds/${roundId}/monthly/compare`);
    await submitMonthly(learner, roundId);
    await submitMonthly(owner, roundId);
    await choose(learner, roundId, { compare: true });
    expect((await compare(learner)).json()).toEqual({ shown: 'not_shared' });
    expect((await compare(owner)).json()).toEqual({ shown: 'not_shared' });
    await choose(owner, roundId, { compare: true });
    const shown = (await compare(learner)).json();
    expect(shown).toMatchObject({ shown: 'shown', mine: { correct: 1, total: 2 } });
    expect(shown.others).toEqual([{ correct: 1, total: 2 }]);
    expect(JSON.stringify(shown)).not.toContain('@');
    const { browser: stranger } = await registeredBrowser(suite.app());
    expect((await compare(stranger)).statusCode).toBe(404);
    expect((await stranger.get(`/api/study/rounds/${roundId}/me`)).statusCode).toBe(404);
    await owner.post(`/api/study/invites/${inviteId}/revoke`, {});
    expect((await compare(learner)).statusCode).toBe(404);
    expect((await choose(learner, roundId, { compare: false })).statusCode).toBe(404);
    expect((await compare(owner)).json()).toEqual({ shown: 'not_shared' });
  });
});
