import { describe, expect, it } from 'vitest';
import { bankWith } from '../support/channels.js';
import { registeredBrowser } from '../support/client.js';
import { acceptInvite, invitedLearner } from '../support/invites.js';
import { useReviewSuite } from '../support/questions.js';
import { answer, startTutor } from '../support/study.js';

// NAV-01: a Tutor session's map: answered, the learner's own flags, right or wrong once sent;
// reached only through a session the account may still open.

const suite = useReviewSuite({ pglite: true });
const mapOf = (id: string) => `/api/study/sessions/${id}/map`;

describe('the Tutor session map (NAV-01)', () => {
  it('shows answered, flagged and right or wrong only for sent answers', async () => {
    const { owner, bankId } = await bankWith(suite, 3);
    const id = await startTutor(owner, bankId, 3);
    await answer(owner, id, 0, ['B']);
    await owner.put(`/api/study/sessions/${id}/items/1/mark`, { flagged: true });
    const map = (await owner.get(mapOf(id))).json();
    expect(map.items).toEqual([
      { position: 0, answered: true, flagged: false, correct: true },
      { position: 1, answered: false, flagged: true, correct: null },
      { position: 2, answered: false, flagged: false, correct: null },
    ]);
  });

  it('refuses an exam (its map never shows correctness) and other accounts', async () => {
    const { owner, bankId } = await bankWith(suite, 1);
    const exam = await owner.post('/api/study/sessions', {
      scope: { bankIds: [bankId] },
      kind: 'random',
      size: 1,
      mode: 'exam',
      timing: { kind: 'none' },
    });
    expect((await owner.get(mapOf(exam.json().id as string))).statusCode).toBe(400);
    const tutor = await startTutor(owner, bankId, 1);
    const { browser: other } = await registeredBrowser(suite.app());
    expect((await other.get(mapOf(tutor))).statusCode).toBe(404);
  });

  it('shows a learner only their own flags, and nothing after the invitation is withdrawn', async () => {
    const { owner, bankId, ids, learner, inviteId, code } = await invitedLearner(suite, {
      count: 1,
    });
    await owner.put(`/api/questions/${ids[0] ?? ''}/mark`, { flagged: true });
    await acceptInvite(learner, inviteId, code);
    const id = await startTutor(learner, bankId, 1);
    expect((await learner.get(mapOf(id))).json().items[0].flagged).toBe(false);
    await owner.post(`/api/study/invites/${inviteId}/revoke`);
    expect((await learner.get(mapOf(id))).statusCode).toBe(404);
  });
});
