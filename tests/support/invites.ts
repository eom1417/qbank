import { expect } from 'vitest';
import { bankWith } from './channels.js';
import { registeredBrowser, type createClient } from './client.js';
import type { useReviewSuite } from './questions.js';

type Browser = ReturnType<typeof createClient>;

/** The invited account accepts with the owner's one-time code (M49). */
export const acceptInvite = (browser: Browser, inviteId: string, code: string) =>
  browser.post(`/api/study/invites/${inviteId}/accept`, { code });

/** An owner's bank of `count` questions, and a registered learner invited to study it (M43). */
export async function invitedLearner(
  suite: ReturnType<typeof useReviewSuite>,
  options: { days?: number; count?: number } = {},
) {
  const { owner, bankId, ids } = await bankWith(suite, options.count ?? 3);
  const { browser: learner, payload } = await registeredBrowser(suite.app());
  const sent = await owner.post('/api/study/invites', {
    email: payload.email,
    bankIds: [bankId],
    days: options.days ?? 30,
  });
  expect(sent.statusCode).toBe(201);
  const { id: inviteId, code } = sent.json() as { id: string; code: string };
  return { owner, bankId, ids, learner, inviteId, code };
}

/** A new registered learner who accepted the owner's invitation to these banks (and years). */
export async function acceptedLearner(
  app: Parameters<typeof registeredBrowser>[0],
  owner: Browser,
  invite: { bankIds: string[]; years?: number[] },
) {
  const { browser: learner, payload } = await registeredBrowser(app);
  const sent = await owner.post('/api/study/invites', { email: payload.email, ...invite });
  const { id, code } = sent.json() as { id: string; code: string };
  await acceptInvite(learner, id, code);
  return { learner, inviteId: id };
}
