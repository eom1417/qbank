import { describe, expect, it } from 'vitest';
import { registeredBrowser, type createClient } from '../support/client.js';
import { invitedLearner } from '../support/invites.js';
import { useReviewSuite } from '../support/questions.js';
import { answer } from '../support/study.js';

// M45–M46 (DEC-53): an owner's round over a bank, for them and the people they invited. Each
// week one shared review set (Tutor), each month one assessment (a timed exam), the same for
// every member, one session each per period. The week's results are counts, never names, and
// only after one's own session; the month's are one's own only.

type Browser = ReturnType<typeof createClient>;
let now = new Date('2026-12-15T10:00:00Z');
const suite = useReviewSuite({ clock: { now: () => now } });

async function roundWithLearner(size = 3) {
  const world = await invitedLearner(suite, { count: 4 });
  await world.learner.post(`/api/study/invites/${world.inviteId}/accept`, {});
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

  it('shows counts only after one finished, and only once two members answered', async () => {
    const { owner, learner, roundId } = await roundWithLearner(2);
    const review = (browser: Browser) => browser.get(`/api/study/rounds/${roundId}/weekly`);
    const mine = (await start(owner, roundId, 'weekly')).json();
    expect((await review(owner)).json().shown).toBe('finish_first');
    await answerAll(owner, mine.id, 2);
    expect((await review(owner)).json().shown).toBe('too_few');
    const theirs = (await start(learner, roundId, 'weekly')).json();
    await answerAll(learner, theirs.id, 2, 'A');
    const shown = (await review(learner)).json();
    expect(shown).toMatchObject({ shown: 'shown', participants: 2 });
    expect(shown.questions).toHaveLength(2);
    expect(shown.questions[0]).toMatchObject({ answered: 2, correct: 1, mineCorrect: false });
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
