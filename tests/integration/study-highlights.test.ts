import { describe, expect, it } from 'vitest';
import { bankWith } from '../support/channels.js';
import { registeredBrowser, type createClient } from '../support/client.js';
import { acceptInvite, invitedLearner } from '../support/invites.js';
import { useReviewSuite } from '../support/questions.js';
import { answer, startTutor } from '../support/study.js';

// STU-04, SHR-01: a learner's own highlights, kept on the question version the item asks,
// reached only through a session the account may still open.

type Browser = ReturnType<typeof createClient>;
const suite = useReviewSuite({ pglite: true });
const at = (id: string, p = 0) => `/api/study/sessions/${id}/items/${p}/highlights`;
const add = (browser: Browser, id: string, body: object) => browser.post(at(id), body);
const list = async (browser: Browser, id: string) =>
  (await browser.get(at(id))).json() as { version: number; highlights: { id: string }[] };

/** An owner's Tutor session over one question whose explanation is known. */
async function ownerSession() {
  const { owner, bankId, ids } = await bankWith(suite, 1);
  await suite.app
    .db()
    .updateTable('question')
    .set({ explanation: 'Because B is right.' })
    .where('id', 'in', ids)
    .execute();
  return { owner, ids, sessionId: await startTutor(owner, bankId, 1) };
}

describe('highlights are the learner’s own, on the version asked (STU-04)', () => {
  it('adds, lists and removes one highlight among several', async () => {
    const { owner, sessionId } = await ownerSession();
    const first = await add(owner, sessionId, { field: 'stem', start: 0, end: 8 });
    expect(first.statusCode).toBe(201);
    await add(owner, sessionId, { field: 'option:B', start: 0, end: 6 });
    const { highlights, version } = await list(owner, sessionId);
    expect(version).toBe(1);
    expect(highlights).toMatchObject([
      { field: 'stem', start: 0, end: 8 },
      { field: 'option:B', start: 0, end: 6 },
    ]);
    const gone = await owner.delete(`${at(sessionId)}/${highlights[0]?.id ?? ''}`);
    expect(gone.statusCode).toBe(204);
    expect((await list(owner, sessionId)).highlights).toMatchObject([{ field: 'option:B' }]);
  });

  it('refuses offsets beyond the text and a field the question does not have', async () => {
    const { owner, sessionId } = await ownerSession();
    expect((await add(owner, sessionId, { field: 'stem', start: 0, end: 999 })).statusCode).toBe(
      400,
    );
    expect((await add(owner, sessionId, { field: 'case', start: 0, end: 1 })).statusCode).toBe(400);
    expect((await add(owner, sessionId, { field: 'stem', start: 4, end: 4 })).statusCode).toBe(400);
  });
});

describe('highlights follow what the learner may see (STU-04)', () => {
  it('refuses the explanation before the solution is shown, and allows it after', async () => {
    const { owner, sessionId } = await ownerSession();
    const early = await add(owner, sessionId, { field: 'explanation', start: 0, end: 7 });
    expect(early.statusCode).toBe(400);
    expect(early.json().error.fields).toEqual({ field: 'not_shown' });
    expect((await answer(owner, sessionId, 0, ['B'])).statusCode).toBe(200);
    const later = await add(owner, sessionId, { field: 'explanation', start: 0, end: 7 });
    expect(later.statusCode).toBe(201);
  });

  it('shows none of another version’s highlights (no silent reattachment)', async () => {
    const { owner, ids, sessionId } = await ownerSession();
    await add(owner, sessionId, { field: 'stem', start: 0, end: 4 });
    const [row] = await suite.app.db().selectFrom('question_highlight').selectAll().execute();
    if (!row) throw new Error('the highlight was not stored');
    await suite.app
      .db()
      .insertInto('question_highlight')
      .values({ ...row, id: crypto.randomUUID(), version: 2, question_id: ids[0] ?? '' })
      .execute();
    expect((await list(owner, sessionId)).highlights).toHaveLength(1);
  });
});

describe('highlights stay private to the learner (STU-04, SHR-01)', () => {
  it('gives another account the neutral 404 everywhere', async () => {
    const { owner, sessionId } = await ownerSession();
    await add(owner, sessionId, { field: 'stem', start: 0, end: 4 });
    const [mine] = (await list(owner, sessionId)).highlights;
    const { browser: other } = await registeredBrowser(suite.app());
    const codes = await Promise.all([
      other.get(at(sessionId)),
      add(other, sessionId, { field: 'stem', start: 0, end: 4 }),
      other.delete(`${at(sessionId)}/${mine?.id ?? ''}`),
    ]);
    expect(codes.map((r) => r.statusCode)).toEqual([404, 404, 404]);
    expect((await list(owner, sessionId)).highlights).toHaveLength(1);
  });

  it('lets an invited learner highlight, and ends it when the invitation is withdrawn', async () => {
    const { owner, bankId, learner, inviteId, code } = await invitedLearner(suite, { count: 1 });
    await acceptInvite(learner, inviteId, code);
    const sessionId = await startTutor(learner, bankId, 1);
    expect((await add(learner, sessionId, { field: 'stem', start: 0, end: 4 })).statusCode).toBe(
      201,
    );
    const [mine] = (await list(learner, sessionId)).highlights;
    expect((await owner.post(`/api/study/invites/${inviteId}/revoke`)).statusCode).toBe(204);
    const codes = await Promise.all([
      learner.get(at(sessionId)),
      add(learner, sessionId, { field: 'stem', start: 0, end: 4 }),
      learner.delete(`${at(sessionId)}/${mine?.id ?? ''}`),
    ]);
    expect(codes.map((r) => r.statusCode)).toEqual([404, 404, 404]);
  });
});
