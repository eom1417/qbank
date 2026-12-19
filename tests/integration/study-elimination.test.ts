import { describe, expect, it } from 'vitest';
import { bankWith } from '../support/channels.js';
import { registeredBrowser, type createClient } from '../support/client.js';
import { acceptInvite, invitedLearner } from '../support/invites.js';
import { useReviewSuite } from '../support/questions.js';
import { answer, itemAt, startTutor } from '../support/study.js';

// STU-05: options struck out on a session item: toggled and undone, kept across reloads, never
// chosen while struck, read only once answered, and never a change to the question itself.

const suite = useReviewSuite({ pglite: true });
const strike = (browser: ReturnType<typeof createClient>, id: string, letters: string[], p = 0) =>
  browser.put(`/api/study/sessions/${id}/items/${p}/eliminated`, { letters });

async function startExam(owner: ReturnType<typeof createClient>, bankId: string) {
  const body = { scope: { bankIds: [bankId] }, kind: 'random', size: 1, mode: 'exam' };
  const started = await owner.post('/api/study/sessions', { ...body, timing: { kind: 'none' } });
  return started.json().id as string;
}

describe('striking out options (STU-05)', () => {
  it('toggles and undoes, persists, and blocks choosing a struck option', async () => {
    const { owner, bankId, ids } = await bankWith(suite, 1);
    const id = await startTutor(owner, bankId, 1);
    expect((await strike(owner, id, ['C', 'A'])).json().eliminated).toEqual(['A', 'C']);
    expect((await itemAt(owner, id, 0)).json().eliminated).toEqual(['A', 'C']);
    const refused = await answer(owner, id, 0, ['A']);
    expect(refused.statusCode).toBe(400);
    expect(refused.json().error.fields).toEqual({ chosen: 'eliminated' });
    expect((await strike(owner, id, ['C'])).json().eliminated).toEqual(['C']);
    expect((await answer(owner, id, 0, ['A'])).statusCode).toBe(200);
    const [question] = await suite.app
      .db()
      .selectFrom('question')
      .select('options')
      .where('id', '=', ids[0] ?? '')
      .execute();
    expect((question?.options as unknown[]).length).toBe(4);
  });

  it('is read only once the item is answered', async () => {
    const { owner, bankId } = await bankWith(suite, 1);
    const id = await startTutor(owner, bankId, 1);
    await answer(owner, id, 0, ['B']);
    expect((await strike(owner, id, ['A'])).statusCode).toBe(409);
  });

  it('clears the saved exam answer when it is struck out, and refuses it until restored', async () => {
    const { owner, bankId } = await bankWith(suite, 1);
    const id = await startExam(owner, bankId);
    await owner.put(`/api/study/sessions/${id}/items/0/choice`, { chosen: ['B'] });
    expect((await strike(owner, id, ['B'])).json()).toMatchObject({ saved: [], eliminated: ['B'] });
    const again = await owner.put(`/api/study/sessions/${id}/items/0/choice`, { chosen: ['B'] });
    expect(again.statusCode).toBe(400);
    await owner.post(`/api/study/sessions/${id}/submit`, { confirm: true });
    expect((await strike(owner, id, [])).statusCode).toBe(409);
  });
});

describe('striking out options is the learner’s own (STU-05)', () => {
  it('refuses letters the question does not have', async () => {
    const { owner, bankId } = await bankWith(suite, 1);
    const id = await startTutor(owner, bankId, 1);
    expect((await strike(owner, id, ['J'])).statusCode).toBe(400);
  });

  it('gives another account and a withdrawn learner the neutral 404', async () => {
    const { owner, bankId, learner, inviteId, code } = await invitedLearner(suite, { count: 1 });
    await acceptInvite(learner, inviteId, code);
    const id = await startTutor(learner, bankId, 1);
    expect((await strike(learner, id, ['A'])).statusCode).toBe(200);
    const { browser: other } = await registeredBrowser(suite.app());
    expect((await strike(other, id, ['A'])).statusCode).toBe(404);
    expect((await strike(owner, id, ['A'])).statusCode).toBe(404);
    await owner.post(`/api/study/invites/${inviteId}/revoke`);
    expect((await strike(learner, id, [])).statusCode).toBe(404);
  });
});
