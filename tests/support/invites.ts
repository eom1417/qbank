import { expect } from 'vitest';
import { bankWith } from './channels.js';
import { registeredBrowser } from './client.js';
import type { useReviewSuite } from './questions.js';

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
  return { owner, bankId, ids, learner, inviteId: sent.json().id as string };
}
