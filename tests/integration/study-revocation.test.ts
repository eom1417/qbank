import { describe, expect, it } from 'vitest';
import type { createClient } from '../support/client.js';
import { acceptInvite, invitedLearner } from '../support/invites.js';
import { useReviewSuite } from '../support/questions.js';
import { FAKE_INSTANCES } from '../support/fake-ai-host.js';
import { answer, itemAt, startTutor } from '../support/study.js';

// M51 (§25): withdrawing an invitation, or its expiry, ends the learner's access at once: no
// session started before it opens again, nor its questions, solutions, pictures, explanation,
// retry or position. The learner's own record of answers stays theirs (not deleted).

type Browser = ReturnType<typeof createClient>;
const suite = useReviewSuite();
const UNKNOWN = '00000000-0000-4000-8000-000000000000';

/** A learner with one answered and one open session on the owner's library. */
async function studying() {
  const setup = await invitedLearner(suite, { count: 3 });
  await acceptInvite(setup.learner, setup.inviteId, setup.code);
  const sessionId = await startTutor(setup.learner, setup.bankId, 2);
  expect((await answer(setup.learner, sessionId, 0, ['A'])).statusCode).toBe(200);
  return { ...setup, sessionId };
}

/** Every way into one session, by status code. */
async function reach(learner: Browser, id: string) {
  const at = `/api/study/sessions/${id}`;
  const calls = [
    learner.get(at),
    itemAt(learner, id, 0),
    itemAt(learner, id, 1),
    answer(learner, id, 1, ['B']),
    learner.get(`${at}/summary`),
    learner.post(`${at}/position`, { position: 1 }),
    learner.post(`${at}/retry-wrong`, {}),
    learner.post(`${at}/items/0/ai-explanation`, { instanceId: FAKE_INSTANCES.explainer }),
    learner.get(`${at}/pictures/${UNKNOWN}`),
    learner.post(`${at}/finish`, {}),
  ];
  return (await Promise.all(calls)).map((reply) => reply.statusCode);
}

describe('withdrawing an invitation ends access at once (M51)', () => {
  it('opens no part of a session started before the withdrawal', async () => {
    const { owner, learner, inviteId, sessionId } = await studying();
    expect((await learner.get(`/api/study/sessions/${sessionId}`)).statusCode).toBe(200);
    expect((await owner.post(`/api/study/invites/${inviteId}/revoke`)).statusCode).toBe(204);
    expect(new Set(await reach(learner, sessionId))).toEqual(new Set([404]));
    const open = (await learner.get('/api/study/sessions')).json().sessions as { id: string }[];
    expect(open.map((s) => s.id)).not.toContain(sessionId);
  });

  it('ends access the same way when the invitation expires', async () => {
    const { learner, inviteId, sessionId } = await studying();
    await suite.app
      .db()
      .updateTable('study_invite')
      .set({ expires_at: new Date(Date.now() - 1000) })
      .where('id', '=', inviteId)
      .execute();
    expect(new Set(await reach(learner, sessionId))).toEqual(new Set([404]));
  });

  it("keeps the owner's own sessions and a still-invited learner's sessions open", async () => {
    const { owner, bankId, learner, sessionId } = await studying();
    const own = await startTutor(owner, bankId, 1);
    expect((await owner.get(`/api/study/sessions/${own}`)).statusCode).toBe(200);
    expect((await itemAt(learner, sessionId, 1)).statusCode).toBe(200);
    expect((await owner.get(`/api/study/sessions/${sessionId}`)).statusCode).toBe(404);
  });
});
