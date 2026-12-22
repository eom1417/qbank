import { expect } from 'vitest';
import { registeredBrowser, type createClient } from './client.js';
import { acceptInvite, invitedLearner } from './invites.js';
import type { useReviewSuite } from './questions.js';
import { answer, itemAt } from './study.js';

type Browser = ReturnType<typeof createClient>;
type Suite = ReturnType<typeof useReviewSuite>;
export type RoundKindName = 'weekly' | 'monthly' | 'weekly_exam';

/** An owner's round over one bank of `count` questions, with one invited learner (M45). */
export async function roundWithLearner(suite: Suite, size = 3, count = 4) {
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

/** Another registered account invited by the owner to the bank, and accepted. */
export async function secondLearner(suite: Suite, owner: Browser, bankId: string) {
  const { browser, payload } = await registeredBrowser(suite.app());
  const sent = await owner.post('/api/study/invites', { email: payload.email, bankIds: [bankId] });
  await acceptInvite(browser, sent.json().id as string, sent.json().code as string);
  return browser;
}

export const start = (browser: Browser, roundId: string, kind: RoundKindName) =>
  browser.post(`/api/study/rounds/${roundId}/start`, { kind });

export const choose = (browser: Browser, roundId: string, choices: object) =>
  browser.put(`/api/study/rounds/${roundId}/me`, choices);

export async function answerAll(browser: Browser, sessionId: string, total: number, chosen = 'B') {
  for (let position = 0; position < total; position += 1)
    await answer(browser, sessionId, position, [chosen]);
  await browser.post(`/api/study/sessions/${sessionId}/finish`, {});
}

export const questionIdsOf = async (browser: Browser, sessionId: string, total: number) =>
  Promise.all(
    Array.from(
      { length: total },
      async (_, position) => (await itemAt(browser, sessionId, position)).json().questionId,
    ),
  );

/**
 * An untimed exam of the member over `size` questions of the bank, with the questions at these
 * positions flagged in it (`study_item.flagged`, DEC-53); the session and the flagged ids.
 */
export async function flagSome(browser: Browser, bankId: string, size: number, at: number[]) {
  const body = { scope: { bankIds: [bankId] }, kind: 'random', size, mode: 'exam' };
  const started = await browser.post('/api/study/sessions', { ...body, timing: { kind: 'none' } });
  const session = started.json().id as string;
  for (const position of at)
    await browser.put(`/api/study/sessions/${session}/items/${position}/flag`, { flagged: true });
  const ids = await questionIdsOf(browser, session, size);
  return { session, flagged: at.map((position) => ids[position] as string), ids };
}
