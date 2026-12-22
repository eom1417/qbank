import { describe, expect, it } from 'vitest';
import { registeredBrowser, type createClient } from '../support/client.js';
import { bankWith } from '../support/channels.js';
import { acceptInvite, invitedLearner } from '../support/invites.js';
import { useReviewSuite } from '../support/questions.js';
import { answer, itemAt, previewStatus, startTutor } from '../support/study.js';

// M43 (DEC-51): an owner invites one registered person to study chosen banks, read only. Only
// the invited account may accept, only after accepting may it study, and the owner's withdrawal
// or the expiry stops every session on it at once (M51). Everyone else gets the neutral not-found.

type Browser = ReturnType<typeof createClient>;
const suite = useReviewSuite();
const app = () => suite.app();

const invited = (days = 30) => invitedLearner(suite, { days });

const expire = (id: string) =>
  suite.app
    .db()
    .updateTable('study_invite')
    .set({ expires_at: new Date(Date.now() - 1000) })
    .where('id', '=', id)
    .execute();

const received = async (browser: Browser) =>
  (await browser.get('/api/study/invites')).json().received as { id: string; status: string }[];

describe('inviting a person to study (M43)', () => {
  it('lets only the invited account accept, then study the bank in its own record', async () => {
    const { owner, bankId, learner, inviteId, code } = await invited();
    const { browser: stranger } = await registeredBrowser(app());
    expect(await received(stranger)).toEqual([]);
    expect((await acceptInvite(stranger, inviteId, code)).statusCode).toBe(404);
    expect(await received(learner)).toMatchObject([{ id: inviteId, status: 'pending' }]);
    expect(
      (await learner.post('/api/study/preview', { scope: { bankIds: [bankId] }, kind: 'random' }))
        .statusCode,
    ).toBe(404);
    expect((await acceptInvite(learner, inviteId, 'wrong-code')).statusCode).toBe(404);
    expect((await learner.post(`/api/study/invites/${inviteId}/accept`, {})).statusCode).toBe(400);
    expect((await acceptInvite(learner, inviteId, code)).statusCode).toBe(204);
    const sessionId = await startTutor(learner, bankId, 2);
    const { name } = (await owner.get(`/api/banks/${bankId}`)).json();
    expect((await learner.get('/api/study/sessions')).json().sessions).toMatchObject([
      { id: sessionId, bankNames: [name] },
    ]);
    const history = async () => (await learner.get('/api/analytics/sessions')).json().sessions;
    expect(await history()).toMatchObject([{ id: sessionId, bankNames: [name] }]);
    expect((await itemAt(learner, sessionId, 0)).statusCode).toBe(200);
    expect((await answer(learner, sessionId, 0, ['B'])).statusCode).toBe(200);
    expect((await owner.get(`/api/study/sessions/${sessionId}`)).statusCode).toBe(404);
    const ownerSessions = (await owner.get('/api/study/sessions')).json();
    expect(JSON.stringify(ownerSessions)).not.toContain(sessionId);
    expect(await previewStatus(stranger, bankId)).toBe(404);
  });

  it('keeps the library read only: no question, edit, source or export for the learner', async () => {
    const { owner, bankId, ids, learner, inviteId, code } = await invited();
    await acceptInvite(learner, inviteId, code);
    const id = ids[0] ?? '';
    const expectedVersion = (await owner.get(`/api/questions/${id}`)).json().version as number;
    expect((await learner.get(`/api/questions/${id}`)).statusCode).toBe(404);
    const edit = { expectedVersion, stem: 'Changed?' };
    expect((await learner.patch(`/api/questions/${id}`, edit)).statusCode).toBe(404);
    expect((await owner.get(`/api/questions/${id}`)).json().stem).not.toBe('Changed?');
    expect((await learner.get(`/api/banks/${bankId}/sources`)).statusCode).toBe(404);
    expect((await learner.get(`/api/banks/${bankId}/export`)).statusCode).toBe(404);
    expect(
      (await learner.post('/api/study/invites', { email: 'x@example.test', bankIds: [bankId] }))
        .statusCode,
    ).toBe(404);
  });
});

describe('who may be invited (M43)', () => {
  it("refuses inviting oneself or to a bank that is not the owner's", async () => {
    const { owner, bankId } = await bankWith(suite, 1);
    const me = (await owner.get('/api/auth/me')).json().email as string;
    const self = await owner.post('/api/study/invites', { email: me, bankIds: [bankId] });
    expect(self.statusCode).toBe(400);
    const { bankId: other } = await bankWith(suite, 1);
    const foreign = await owner.post('/api/study/invites', {
      email: 'a@example.test',
      bankIds: [other],
    });
    expect(foreign.statusCode).toBe(404);
  });
});

describe('ending an invitation (M43)', () => {
  it('stops new and past sessions when the owner withdraws it (M51)', async () => {
    const { owner, bankId, learner, inviteId, code } = await invited();
    await acceptInvite(learner, inviteId, code);
    const past = await startTutor(learner, bankId, 1);
    // Theirs while the invitation lives: the history has it, though the bank is another's.
    const history = async () => (await learner.get('/api/analytics/sessions')).json().sessions;
    expect(await history()).toMatchObject([{ id: past }]);
    expect((await owner.post(`/api/study/invites/${inviteId}/revoke`)).statusCode).toBe(204);
    expect(await history()).toEqual([]);
    expect((await learner.post(`/api/study/invites/${inviteId}/revoke`)).statusCode).toBe(404);
    const start = await learner.post('/api/study/sessions', {
      scope: { bankIds: [bankId] },
      kind: 'random',
      size: 1,
      mode: 'tutor',
    });
    expect(start.statusCode).toBe(404);
    expect((await learner.get(`/api/study/sessions/${past}`)).statusCode).toBe(404);
    expect(await received(learner)).toMatchObject([{ id: inviteId, status: 'revoked' }]);
  });

  it('stops new sessions once it expires, and cannot be accepted after', async () => {
    const { bankId, learner, inviteId, code } = await invited(1);
    await acceptInvite(learner, inviteId, code);
    const scope = { scope: { bankIds: [bankId] } };
    expect((await learner.post('/api/study/facets', scope)).statusCode).toBe(200);
    await expire(inviteId);
    expect((await learner.post('/api/study/facets', scope)).statusCode).toBe(404);
    expect(await received(learner)).toMatchObject([{ id: inviteId, status: 'expired' }]);
    const late = await invited(1);
    await expire(late.inviteId);
    expect((await acceptInvite(late.learner, late.inviteId, late.code)).statusCode).toBe(404);
  });

  it("serves no picture outside the learner's own session", async () => {
    const { bankId, learner, inviteId, code } = await invited();
    await acceptInvite(learner, inviteId, code);
    const sessionId = await startTutor(learner, bankId, 1);
    const unknown = '00000000-0000-4000-8000-000000000000';
    expect(
      (await learner.get(`/api/study/sessions/${sessionId}/pictures/${unknown}`)).statusCode,
    ).toBe(404);
    const { browser: stranger } = await registeredBrowser(app());
    expect(
      (await stranger.get(`/api/study/sessions/${sessionId}/pictures/${unknown}`)).statusCode,
    ).toBe(404);
  });
});

describe("the owner's marks stay the owner's (M43 privacy)", () => {
  it("never filters a learner's session by the owner's flags or favourites", async () => {
    const { owner, bankId, ids, learner, inviteId, code } = await invited();
    await acceptInvite(learner, inviteId, code);
    const id = ids[0] ?? '';
    const marked = await owner.put(`/api/questions/${id}/mark`, { flagged: true, favorite: true });
    expect(marked.statusCode).toBe(200);
    const preview = (browser: Browser, scope: object, kind: string) =>
      browser.post('/api/study/preview', { scope: { bankIds: [bankId], ...scope }, kind });
    expect((await preview(owner, {}, 'flagged')).json().available).toBe(1);
    expect((await preview(owner, { favoritesOnly: true }, 'random')).json().available).toBe(1);
    expect((await preview(learner, {}, 'flagged')).json().available).toBe(0);
    expect((await preview(learner, { favoritesOnly: true }, 'random')).json().available).toBe(0);
    expect((await preview(learner, { flaggedOnly: true }, 'random')).json().available).toBe(0);
  });
});

describe('the one-time code binds an invitation to its person (M49)', () => {
  it('lets no one accept with the e-mail alone, and never lists the code again', async () => {
    const { owner, learner, inviteId, code } = await invited();
    expect(code.length).toBeGreaterThanOrEqual(12);
    expect(JSON.stringify((await owner.get('/api/study/invites')).json())).not.toContain(code);
    expect(JSON.stringify(await received(learner))).not.toContain(code);
    expect((await acceptInvite(learner, inviteId, `${code}x`)).statusCode).toBe(404);
    expect(await received(learner)).toMatchObject([{ id: inviteId, status: 'pending' }]);
  });

  it('cannot accept an invitation sent before codes existed', async () => {
    const { learner, inviteId, code } = await invited();
    await suite.app
      .db()
      .updateTable('study_invite')
      .set({ code_hash: null })
      .where('id', '=', inviteId)
      .execute();
    expect((await acceptInvite(learner, inviteId, code)).statusCode).toBe(404);
  });
});

describe('an invited learner’s own insights (S-19)', () => {
  it('count the answers on the shared bank, and stop when the owner withdraws it', async () => {
    const { owner, bankId, learner, inviteId, code } = await invited();
    await acceptInvite(learner, inviteId, code);
    await answer(learner, await startTutor(learner, bankId, 2), 0, ['B']);
    const insights = async (browser: Browser) =>
      (await browser.get('/api/analytics/insights')).json() as { answered: number };
    expect(await insights(learner)).toMatchObject({ answered: 1, unique: 1 });
    expect(await insights(owner)).toMatchObject({ answered: 0 });
    const due = (await learner.get('/api/analytics/due?timeZone=UTC')).json();
    expect(due.days.reduce((n: number, d: { due: number }) => n + d.due, 0)).toBe(1);
    await owner.post(`/api/study/invites/${inviteId}/revoke`, {});
    expect(await insights(learner)).toMatchObject({ answered: 0 });
  });
});
