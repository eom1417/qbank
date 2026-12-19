import { describe, expect, it } from 'vitest';
import { bankWith } from '../support/channels.js';
import { registeredBrowser } from '../support/client.js';
import { acceptInvite, invitedLearner } from '../support/invites.js';
import { useReviewSuite } from '../support/questions.js';
import { itemAt, startTutor } from '../support/study.js';

// DF-10: flag, favourite and report from a session item work for the owner and for an invited
// learner, each in their own record; a stranger and a withdrawn learner get the neutral 404.

const suite = useReviewSuite({ pglite: true });
const at = (id: string) => `/api/study/sessions/${id}/items/0`;

describe('marks and reports from a session item (DF-10)', () => {
  it('lets the owner flag, favourite and report', async () => {
    const { owner, bankId } = await bankWith(suite, 1);
    const id = await startTutor(owner, bankId, 1);
    const marked = await owner.put(`${at(id)}/mark`, { flagged: true, favorite: true });
    expect(marked.json()).toEqual({ flagged: true, favorite: true });
    expect((await itemAt(owner, id, 0)).json()).toMatchObject({ flagged: true, favorite: true });
    expect((await owner.post(`${at(id)}/report`, { kind: 'ambiguous' })).statusCode).toBe(204);
  });

  it("lets an invited learner mark privately and report to the owner's review", async () => {
    const { owner, bankId, learner, inviteId, code } = await invitedLearner(suite, { count: 1 });
    await acceptInvite(learner, inviteId, code);
    const id = await startTutor(learner, bankId, 1);
    const marked = await learner.put(`${at(id)}/mark`, { flagged: true });
    expect(marked.json()).toEqual({ flagged: true, favorite: false });
    expect((await learner.post(`${at(id)}/report`, { kind: 'wrong_key' })).statusCode).toBe(204);
    expect((await itemAt(learner, id, 0)).json()).toMatchObject({ flagged: true });
    const ownerSession = await startTutor(owner, bankId, 1);
    expect((await itemAt(owner, ownerSession, 0)).json().flagged).toBe(false);
    const questionId = (await itemAt(learner, id, 0)).json().questionId as string;
    const reports = await owner.get(`/api/questions/${questionId}/reports`);
    expect(reports.json().reports).toMatchObject([{ kind: 'wrong_key' }]);
  });

  it('gives a stranger and a withdrawn learner the neutral 404', async () => {
    const { owner, bankId, learner, inviteId, code } = await invitedLearner(suite, { count: 1 });
    await acceptInvite(learner, inviteId, code);
    const id = await startTutor(learner, bankId, 1);
    const { browser: stranger } = await registeredBrowser(suite.app());
    expect((await stranger.put(`${at(id)}/mark`, { flagged: true })).statusCode).toBe(404);
    expect((await stranger.post(`${at(id)}/report`, { kind: 'other' })).statusCode).toBe(404);
    await owner.post(`/api/study/invites/${inviteId}/revoke`);
    expect((await learner.put(`${at(id)}/mark`, { flagged: false })).statusCode).toBe(404);
    expect((await learner.post(`${at(id)}/report`, { kind: 'other' })).statusCode).toBe(404);
  });
});
