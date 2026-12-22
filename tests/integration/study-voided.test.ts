import { describe, expect, it } from 'vitest';
import { voidOpenItems } from '../../src/server/capabilities/study/adapters/voiding.js';
import { bankWith } from '../support/channels.js';
import type { createClient } from '../support/client.js';
import { useReviewSuite } from '../support/questions.js';
import { answer, itemAt, startTutor } from '../support/study.js';

// D4 (owner, 2026-12-19; CNT-01, DF-16, BE-5): a question withdrawn while a session is
// unfinished voids its item there: kept, marked, never answerable, out of the total. Finished
// sessions never change, and an item already answered is left as it is (its scoring awaits
// the owner, REQUIREMENTS §6.5).

type Browser = ReturnType<typeof createClient>;
const suite = useReviewSuite({ pglite: true });
const NOW = new Date('2026-12-22T10:00:00Z');

const withdraw = (questionIds: string[]) =>
  voidOpenItems(suite.app.db(), questionIds, 'withdrawn', NOW);

const questionAt = async (browser: Browser, sessionId: string, position: number) =>
  (await itemAt(browser, sessionId, position)).json().questionId as string;

const summaryOf = async (browser: Browser, sessionId: string) =>
  (await browser.get(`/api/study/sessions/${sessionId}/summary`)).json();

describe('a withdrawn question in an unfinished Tutor session (D4)', () => {
  it('voids the unanswered item, refuses answering it, and leaves it out of the total', async () => {
    const { owner, bankId } = await bankWith(suite, 3);
    const sessionId = await startTutor(owner, bankId, 3);
    await answer(owner, sessionId, 0, ['B']);
    const ids = [await questionAt(owner, sessionId, 0), await questionAt(owner, sessionId, 1)];
    expect(await withdraw(ids)).toBe(1);
    expect((await itemAt(owner, sessionId, 0)).json()).toMatchObject({ voided: false });
    const voided = (await itemAt(owner, sessionId, 1)).json();
    expect(voided).toMatchObject({ voided: true, changeable: false });
    const refused = await answer(owner, sessionId, 1, ['B']);
    expect(refused.statusCode).toBe(409);
    expect(refused.json().error).toMatchObject({ code: 'question_locked' });
    await owner.post(`/api/study/sessions/${sessionId}/finish`, {});
    const summary = await summaryOf(owner, sessionId);
    expect(summary).toMatchObject({ total: 2, answered: 1, correct: 1, skipped: 1 });
    expect(summary.items[1]).toMatchObject({ voided: true, outcome: 'unanswered' });
  });

  it('never changes a finished session', async () => {
    const { owner, bankId } = await bankWith(suite, 2);
    const sessionId = await startTutor(owner, bankId, 2);
    await answer(owner, sessionId, 0, ['A']);
    await owner.post(`/api/study/sessions/${sessionId}/finish`, {});
    const before = await summaryOf(owner, sessionId);
    expect(await withdraw([await questionAt(owner, sessionId, 1)])).toBe(0);
    expect(await summaryOf(owner, sessionId)).toEqual(before);
    expect(before).toMatchObject({ total: 2, skipped: 1 });
  });
});

describe('a withdrawn question in an unfinished exam (D4)', () => {
  it('voids only items with no saved choice, and refuses a choice on them', async () => {
    const { owner, bankId } = await bankWith(suite, 3);
    const body = { scope: { bankIds: [bankId] }, kind: 'random', size: 3, mode: 'exam' };
    const exam = (
      await owner.post('/api/study/sessions', { ...body, timing: { kind: 'none' } })
    ).json().id as string;
    const at = `/api/study/sessions/${exam}`;
    await owner.put(`${at}/items/0/choice`, { chosen: ['B'] });
    const ids = await Promise.all([0, 1, 2].map((p) => questionAt(owner, exam, p)));
    expect(await withdraw(ids.slice(0, 2))).toBe(1);
    const refused = await owner.put(`${at}/items/1/choice`, { chosen: ['B'] });
    expect(refused.json().error).toMatchObject({ code: 'question_locked' });
    const state = (await owner.get(`${at}/exam`)).json();
    expect(state.items[1]).toMatchObject({ changeable: false });
    await owner.post(`${at}/submit`, { confirm: true });
    expect(await summaryOf(owner, exam)).toMatchObject({ total: 2, answered: 1, correct: 1 });
  });
});
