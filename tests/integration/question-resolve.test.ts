import { describe, expect, it } from 'vitest';
import { ownerWithBank, registeredBrowser } from '../support/client.js';
import { useReviewSuite } from '../support/questions.js';

const { app, seed } = useReviewSuite();

// BE-18: a held question's reasons are settled one by one, each by the owner checking it against
// the page, in a new version. Reasons about what the answer is are never settled this way.
describe('settling review reasons one by one (BE-18)', () => {
  it('settles the checked reasons in a new version; the rest still hold it', async () => {
    const { owner, bankId } = await ownerWithBank(app());
    const [id] = await seed(owner, bankId, [
      { status: 'needs_review', reasons: ['media_not_kept', 'detection_doubt'] },
    ]);
    const before = (await owner.get(`/api/questions/${id}`)).json();
    const first = await owner.patch(`/api/questions/${id}`, {
      expectedVersion: before.version,
      resolveReasons: ['media_not_kept'],
    });
    expect(first.json()).toMatchObject({
      status: 'needs_review',
      reviewReasons: ['detection_doubt'],
      version: before.version + 1,
    });
    const queue = (await owner.get(`/api/banks/${bankId}/review`)).json().items;
    expect(queue).toMatchObject([{ id, version: before.version + 1 }]);
    const second = await owner.patch(`/api/questions/${id}`, {
      expectedVersion: before.version + 1,
      resolveReasons: ['detection_doubt'],
    });
    expect(second.json()).toMatchObject({ status: 'eligible', reviewReasons: [] });
    const history = (await owner.get(`/api/questions/${id}/history`)).json().versions;
    expect(history[0]).toMatchObject({ origin: 'edit', status: 'eligible' });
  });
});

describe('a check never weakens readiness (BE-18)', () => {
  it('never makes an incomplete question ready: a missing answer still holds it', async () => {
    const { owner, bankId } = await ownerWithBank(app());
    const [id] = await seed(owner, bankId, [
      {
        status: 'needs_review',
        answers: [],
        provenance: 'missing',
        reasons: ['no_answer', 'media_uncertain'],
      },
    ]);
    const { version } = (await owner.get(`/api/questions/${id}`)).json();
    const saved = await owner.patch(`/api/questions/${id}`, {
      expectedVersion: version,
      resolveReasons: ['media_uncertain'],
    });
    expect(saved.json()).toMatchObject({ status: 'needs_review', reviewReasons: ['no_answer'] });
  });

  it('refuses to settle an answer reason by a check, and strangers get nothing', async () => {
    const { owner, bankId } = await ownerWithBank(app());
    const [id] = await seed(owner, bankId, [
      { status: 'needs_review', reasons: ['key_conflict'], provenance: 'conflict' },
    ]);
    const { version } = (await owner.get(`/api/questions/${id}`)).json();
    const refused = await owner.patch(`/api/questions/${id}`, {
      expectedVersion: version,
      resolveReasons: ['key_conflict'],
    });
    expect([refused.statusCode, refused.json().error.code]).toEqual([400, 'validation_failed']);
    expect((await owner.get(`/api/questions/${id}`)).json()).toMatchObject({
      version,
      reviewReasons: ['key_conflict'],
    });
    const { browser: stranger } = await registeredBrowser(app());
    const foreign = await stranger.patch(`/api/questions/${id}`, {
      expectedVersion: version,
      resolveReasons: ['media_uncertain'],
    });
    expect(foreign.statusCode).toBe(404);
  });
});
