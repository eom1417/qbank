import { describe, expect, it } from 'vitest';
import { registeredBrowser, type createClient } from '../support/client.js';
import { acceptInvite, invitedLearner } from '../support/invites.js';
import { useReviewSuite } from '../support/questions.js';
import { itemAt, startTutor } from '../support/study.js';

// BE-1 (owner, 2026-12-21; FR-09-009): an invited learner keeps private notes on the questions
// they study, through their own session; the notes are theirs alone, never the owner's to read,
// and a withdrawn invitation closes them like the session. The owner's notes are unchanged.

type Browser = ReturnType<typeof createClient>;
const suite = useReviewSuite({ pglite: true });
const notesAt = (sessionId: string, position = 0) =>
  `/api/study/sessions/${sessionId}/items/${position}/notes`;
const bodiesOf = async (browser: Browser, url: string) =>
  ((await browser.get(url)).json().notes as { body: string }[]).map((n) => n.body);

/** A learner invited to the owner's bank, with a Tutor session of theirs over it. */
async function learnerSession() {
  const world = await invitedLearner(suite, { count: 2 });
  await acceptInvite(world.learner, world.inviteId, world.code);
  const sessionId = await startTutor(world.learner, world.bankId, 2);
  const questionId = (await itemAt(world.learner, sessionId, 0)).json().questionId as string;
  return { ...world, sessionId, questionId };
}

describe('an invited learner’s own notes (BE-1)', () => {
  it('adds, edits and deletes a note on a question they study', async () => {
    const { learner, sessionId } = await learnerSession();
    const added = await learner.post(notesAt(sessionId), { body: 'Check the dose', labels: [] });
    expect(added.statusCode).toBe(201);
    const [note] = added.json().notes as { id: string; body: string }[];
    expect(note?.body).toBe('Check the dose');
    const changed = await learner.put(`${notesAt(sessionId)}/${note?.id}`, {
      body: 'Dose is per kg',
      labels: ['dose'],
    });
    expect(changed.json().notes).toMatchObject([{ body: 'Dose is per kg', labels: ['dose'] }]);
    const removed = await learner.delete(`${notesAt(sessionId)}/${note?.id}`);
    expect(removed.statusCode).toBe(204);
    expect(await bodiesOf(learner, notesAt(sessionId))).toEqual([]);
  });

  it('keeps the learner’s notes from the owner, and the owner’s from the learner', async () => {
    const { owner, learner, bankId, sessionId, questionId } = await learnerSession();
    await learner.post(notesAt(sessionId), { body: 'Learner secret', labels: [] });
    await owner.post(`/api/questions/${questionId}/notes`, { body: 'Owner own', labels: [] });
    expect(await bodiesOf(owner, `/api/questions/${questionId}/notes`)).toEqual(['Owner own']);
    expect(await bodiesOf(learner, notesAt(sessionId))).toEqual(['Learner secret']);
    expect((await owner.get('/api/review-notes?q=secret')).json().notes).toEqual([]);
    const found = await owner.get('/api/search?q=secret');
    expect(JSON.stringify(found.json())).not.toContain(questionId);
    const ownerSession = await startTutor(owner, bankId, 2);
    const position =
      (await itemAt(owner, ownerSession, 0)).json().questionId === questionId ? 0 : 1;
    expect(await bodiesOf(owner, notesAt(ownerSession, position))).toEqual(['Owner own']);
  });
});

describe('who may reach a learner’s notes (BE-1)', () => {
  it('refuses another learner, a withdrawn learner and someone else’s note', async () => {
    const { owner, learner, inviteId, sessionId } = await learnerSession();
    const mine = await learner.post(notesAt(sessionId), { body: 'Mine', labels: [] });
    const noteId = (mine.json().notes as { id: string }[])[0]?.id;
    const { browser: stranger } = await registeredBrowser(suite.app());
    expect((await stranger.get(notesAt(sessionId))).statusCode).toBe(404);
    expect((await stranger.post(notesAt(sessionId), { body: 'x', labels: [] })).statusCode).toBe(
      404,
    );
    expect((await owner.get(notesAt(sessionId))).statusCode).toBe(404);
    expect((await owner.delete(`/api/review-notes/${noteId}`)).statusCode).toBe(404);
    await owner.post(`/api/study/invites/${inviteId}/revoke`, {});
    expect((await learner.get(notesAt(sessionId))).statusCode).toBe(404);
    expect((await learner.post(notesAt(sessionId), { body: 'y', labels: [] })).statusCode).toBe(
      404,
    );
    expect((await learner.delete(`${notesAt(sessionId)}/${noteId}`)).statusCode).toBe(404);
  });

  it('refuses an empty note and a note id that is not on this question', async () => {
    const { learner, sessionId } = await learnerSession();
    expect((await learner.post(notesAt(sessionId), { body: ' ', labels: [] })).statusCode).toBe(
      400,
    );
    const other = await learner.post(notesAt(sessionId, 1), { body: 'Other', labels: [] });
    const otherId = (other.json().notes as { id: string }[])[0]?.id;
    const wrong = await learner.put(`${notesAt(sessionId, 0)}/${otherId}`, {
      body: 'moved',
      labels: [],
    });
    expect(wrong.statusCode).toBe(404);
    expect(await bodiesOf(learner, notesAt(sessionId, 1))).toEqual(['Other']);
  });
});
