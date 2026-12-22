import { describe, expect, it } from 'vitest';
import { registeredBrowser, type createClient } from '../support/client.js';
import { useReviewSuite } from '../support/questions.js';
import {
  answerAll,
  choose,
  flagSome,
  questionIdsOf,
  roundWithLearner,
  start,
} from '../support/rounds.js';
import { answer, startTutor } from '../support/study.js';

// DEC-67 (owner, 2026-12-22; RND-01, RND-02): the week's review is the exact deduplicated union
// of the flags of the members who share them, never filled at random; the weekly exam is one
// frozen set of those members' flagged and wrongly answered questions, a timed exam each member
// takes once a week, with results private and compared only with consent.

type Browser = ReturnType<typeof createClient>;
const now = new Date('2026-12-15T10:00:00Z');
const suite = useReviewSuite({ clock: { now: () => now } });

const sorted = (ids: readonly string[]) => [...ids].sort();

/** The member's session of the round's kind this period, with its question ids. */
async function setOf(browser: Browser, roundId: string, kind: 'weekly' | 'weekly_exam') {
  const session = (await start(browser, roundId, kind)).json();
  return { session, ids: await questionIdsOf(browser, session.id, session.total) };
}

/** A Tutor session of the member over the bank, answering wrongly at these positions. */
async function answerWrongly(browser: Browser, bankId: string, size: number, at: number[]) {
  const session = await startTutor(browser, bankId, size);
  const ids = await questionIdsOf(browser, session, size);
  for (let position = 0; position < size; position += 1)
    await answer(browser, session, position, [at.includes(position) ? 'A' : 'B']);
  return at.map((position) => ids[position] as string);
}

describe('which flags the weekly review takes (RND-01)', () => {
  it('takes a flag set while studying or in the library, only from who shares it', async () => {
    const { owner, learner, bankId, roundId } = await roundWithLearner(suite, 3, 4);
    await choose(owner, roundId, { shareFlags: true });
    const tutor = await startTutor(owner, bankId, 4);
    const [first, second] = await questionIdsOf(owner, tutor, 4);
    await owner.put(`/api/questions/${first}/mark`, { flagged: true });
    await owner.put(`/api/questions/${second}/mark`, { favorite: true });
    const theirs = await startTutor(learner, bankId, 4);
    await learner.put(`/api/study/sessions/${theirs}/items/3/mark`, { flagged: true });
    expect((await setOf(learner, roundId, 'weekly')).ids).toEqual([first]);
  });
});

describe('the weekly review is the union of shared flags (RND-01)', () => {
  it('takes every shared flag once, from each sharing member, and nothing else', async () => {
    const { owner, learner, bankId, roundId } = await roundWithLearner(suite, 3, 6);
    await choose(owner, roundId, { shareFlags: true });
    await choose(learner, roundId, { shareFlags: true });
    const mine = await flagSome(owner, bankId, 6, [0, 1]);
    const theirs = await flagSome(learner, bankId, 6, [0, 1, 2]);
    const union = [...new Set([...mine.flagged, ...theirs.flagged])];
    const { session, ids } = await setOf(learner, roundId, 'weekly');
    expect(session.total).toBe(union.length);
    expect(sorted(ids)).toEqual(sorted(union));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('never fills the set at random, and leaves out a member who does not share', async () => {
    const { owner, learner, bankId, roundId } = await roundWithLearner(suite, 3, 6);
    await choose(owner, roundId, { shareFlags: true });
    await flagSome(learner, bankId, 6, [0, 1, 2]);
    const mine = await flagSome(owner, bankId, 6, [4]);
    const { session, ids } = await setOf(owner, roundId, 'weekly');
    expect(session.total).toBe(1);
    expect(ids).toEqual(mine.flagged);
  });

  it('with no shared flag there is no set yet, and a later flag still makes one', async () => {
    const { owner, learner, bankId, roundId } = await roundWithLearner(suite, 3, 4);
    const empty = await start(learner, roundId, 'weekly');
    expect(empty.statusCode).toBe(409);
    expect(empty.json().error).toMatchObject({ code: 'not_enough_questions' });
    await choose(learner, roundId, { shareFlags: true });
    const flagged = await flagSome(learner, bankId, 4, [3]);
    expect((await setOf(owner, roundId, 'weekly')).ids).toEqual(flagged.flagged);
  });

  it('keeps the week’s set once drawn, whatever is flagged after', async () => {
    const { owner, learner, bankId, roundId } = await roundWithLearner(suite, 3, 6);
    await choose(owner, roundId, { shareFlags: true });
    const first = await flagSome(owner, bankId, 6, [0]);
    expect((await setOf(owner, roundId, 'weekly')).ids).toEqual(first.flagged);
    await flagSome(owner, bankId, 6, [1, 2, 3]);
    expect((await setOf(learner, roundId, 'weekly')).ids).toEqual(first.flagged);
  });
});

describe('the weekly exam (RND-02)', () => {
  it('asks the sharing members’ flagged and wrongly answered questions, as a timed exam', async () => {
    const { owner, learner, bankId, roundId } = await roundWithLearner(suite, 3, 8);
    await choose(learner, roundId, { shareFlags: true });
    const wrong = await answerWrongly(learner, bankId, 8, [5, 6]);
    const flagged = await flagSome(learner, bankId, 8, [0]);
    await answerWrongly(owner, bankId, 8, [1, 2, 3]);
    const expected = [...new Set([...wrong, ...flagged.flagged])];
    const { session, ids } = await setOf(owner, roundId, 'weekly_exam');
    expect(session).toMatchObject({ mode: 'exam', timing: 'total', total: expected.length });
    expect(session.timingSeconds).toBe(expected.length * 900);
    expect(sorted(ids)).toEqual(sorted(expected));
  });

  it('is one frozen set, one session a member a week, the same for everyone', async () => {
    const { owner, learner, bankId, roundId } = await roundWithLearner(suite, 3, 6);
    await choose(owner, roundId, { shareFlags: true });
    const first = await answerWrongly(owner, bankId, 6, [0]);
    const mine = await setOf(owner, roundId, 'weekly_exam');
    await answerWrongly(owner, bankId, 6, [1, 2]);
    const theirs = await setOf(learner, roundId, 'weekly_exam');
    expect(theirs.ids).toEqual(first);
    expect(theirs.session.id).not.toBe(mine.session.id);
    expect((await start(owner, roundId, 'weekly_exam')).json().id).toBe(mine.session.id);
    const listed = (await learner.get('/api/study/rounds')).json().rounds;
    expect(listed[0].weeklyExam).toEqual({ sessionId: theirs.session.id, finished: false });
  });
});

async function submitExam(browser: Browser, sessionId: string, chosen: string) {
  const at = `/api/study/sessions/${sessionId}`;
  await browser.post(`${at}/items/0/open`, {});
  await browser.put(`${at}/items/0/choice`, { chosen: [chosen] });
  await browser.post(`${at}/submit`, { confirm: true });
}

describe('weekly exam results stay private (RND-02)', () => {
  it('shows each member only their own weeks, compared only among those who agreed', async () => {
    const world = await roundWithLearner(suite, 3, 4);
    const { owner, learner, inviteId, bankId, roundId } = world;
    await choose(owner, roundId, { shareFlags: true });
    await flagSome(owner, bankId, 4, [0]);
    const exam = (browser: Browser) => browser.get(`/api/study/rounds/${roundId}/weekly-exam`);
    const compare = (browser: Browser) =>
      browser.get(`/api/study/rounds/${roundId}/weekly-exam/compare`);
    await submitExam(learner, (await start(learner, roundId, 'weekly_exam')).json().id, 'B');
    await submitExam(owner, (await start(owner, roundId, 'weekly_exam')).json().id, 'A');
    const weeks = (await exam(learner)).json();
    expect(weeks.weeks).toEqual([{ week: weeks.week, finished: true, correct: 1, total: 1 }]);
    expect((await exam(owner)).json().weeks[0]).toMatchObject({ correct: 0 });
    await choose(learner, roundId, { compare: true });
    expect((await compare(learner)).json()).toEqual({ shown: 'not_shared' });
    await choose(owner, roundId, { compare: true });
    const shown = (await compare(learner)).json();
    expect(shown).toMatchObject({ shown: 'shown', mine: { correct: 1, total: 1 } });
    expect(shown.others).toEqual([{ correct: 0, total: 1 }]);
    expect(JSON.stringify(shown)).not.toContain('@');
    const { browser: stranger } = await registeredBrowser(suite.app());
    expect((await exam(stranger)).statusCode).toBe(404);
    expect((await compare(stranger)).statusCode).toBe(404);
    expect((await start(stranger, roundId, 'weekly_exam')).statusCode).toBe(404);
    await owner.post(`/api/study/invites/${inviteId}/revoke`, {});
    expect((await exam(learner)).statusCode).toBe(404);
    expect((await start(learner, roundId, 'weekly_exam')).statusCode).toBe(404);
    expect((await compare(owner)).json()).toEqual({ shown: 'not_shared' });
  });

  it('never lets one member open another member’s exam session', async () => {
    const { owner, learner, bankId, roundId } = await roundWithLearner(suite, 3, 4);
    await choose(owner, roundId, { shareFlags: true });
    await flagSome(owner, bankId, 4, [0]);
    const mine = (await start(owner, roundId, 'weekly_exam')).json().id as string;
    expect((await learner.get(`/api/study/sessions/${mine}`)).statusCode).toBe(404);
    await answerAll(learner, (await start(learner, roundId, 'weekly')).json().id, 1);
    expect((await learner.get(`/api/study/sessions/${mine}/items/0`)).statusCode).toBe(404);
  });
});
