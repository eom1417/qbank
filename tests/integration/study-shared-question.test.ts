import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { acceptedLearner, acceptInvite, invitedLearner } from '../support/invites.js';
import { registeredBrowser, type createClient } from '../support/client.js';
import { useReviewSuite } from '../support/questions.js';
import { storeFigure } from '../support/take.js';

// M43 (DEC-51, SHR-02): an invited learner reads one ready question of a shared bank,
// read-only, with what a tutor session reveals to an invitee once answered (the book's key and
// explanation, placed pictures only) and its own marks; never the owner's notes, marks, review
// reasons or unplaced pictures. Anyone else, a revoked invitation, a held question or another
// edition year: the neutral not-found.

const suite = useReviewSuite({ pglite: true });
const db = () => suite.app.db();
type Browser = ReturnType<typeof createClient>;
let w: Awaited<ReturnType<typeof build>>;

async function build() {
  const invited = await invitedLearner(suite, { count: 3 });
  const [ready = '', held = '', other = ''] = invited.ids;
  await db()
    .updateTable('question')
    .set({ explanation: 'Because B.', review_reasons: ['owner_only_reason'] })
    .where('id', '=', ready)
    .execute();
  await db()
    .updateTable('question')
    .set({ status: 'needs_review' })
    .where('id', '=', held)
    .execute();
  const pictures = {
    question: await storeFigure(db(), ready, { placement: 'question' }),
    option: await storeFigure(db(), ready, { placement: 'option', optionLetter: 'B' }),
    explanation: await storeFigure(db(), ready, { placement: 'explanation' }),
    unplaced: await storeFigure(db(), ready),
    elsewhere: await storeFigure(db(), other, { placement: 'question' }),
  };
  await invited.owner.post(`/api/questions/${ready}/notes`, { body: 'Owner secret', labels: [] });
  await invited.owner.put(`/api/questions/${ready}/mark`, { flagged: true });
  expect((await acceptInvite(invited.learner, invited.inviteId, invited.code)).statusCode).toBe(
    204,
  );
  return { ...invited, ready, held, other, pictures };
}

beforeAll(async () => {
  w = await build();
});

const path = (bankId: string, id: string) => `/api/study/shared/${bankId}/questions/${id}`;
const read = (browser: Browser, id = w.ready, bankId = w.bankId) => browser.get(path(bankId, id));
const picture = (browser: Browser, mediaId: string, id = w.ready) =>
  browser.get(`${path(w.bankId, id)}/pictures/${mediaId}`);

describe('an invited learner reads a shared question (M43)', () => {
  it('shows the question with the key, the explanation and its placed pictures', async () => {
    const answer = await read(w.learner);
    expect(answer.statusCode).toBe(200);
    const item = answer.json();
    expect(item).toMatchObject({
      questionId: w.ready,
      stem: 'Question 1?',
      pictureIds: [w.pictures.question],
      optionPictureIds: { B: [w.pictures.option] },
      changeable: false,
      saved: [],
    });
    expect(item.solution).toEqual({
      chosen: [],
      correct: false,
      answers: ['B'],
      explanation: 'Because B.',
      pictureIds: [w.pictures.explanation],
      studyNote: null,
    });
    expect(item.provenance).toMatchObject({ page: expect.any(Number) });
  });

  it('never carries owner-only data or unplaced pictures', async () => {
    const text = (await read(w.learner)).body;
    expect(text).not.toContain(w.pictures.unplaced);
    expect(text).not.toContain('owner_only_reason');
    expect(text).not.toContain('Owner secret');
  });
});

describe('the learner’s own marks and the pictures (M43, M34)', () => {
  it('shows the learner its own marks, never the owner’s', async () => {
    expect((await read(w.learner)).json()).toMatchObject({ flagged: false, favorite: false });
    const learnerId = (await w.learner.get('/api/auth/me')).json().id as string;
    await db()
      .insertInto('question_mark')
      .values({
        owner_id: learnerId,
        question_id: w.ready,
        flagged: false,
        favorite: true,
        updated_at: new Date(),
      })
      .execute();
    expect((await read(w.learner)).json()).toMatchObject({ flagged: false, favorite: true });
  });

  it('lists the learner’s own notes on it, never the owner’s', async () => {
    const learnerId = (await w.learner.get('/api/auth/me')).json().id as string;
    await db()
      .insertInto('question_note')
      .values({
        id: randomUUID(),
        owner_id: learnerId,
        question_id: w.ready,
        body: 'My own reminder',
        labels: [],
        created_at: new Date(),
      })
      .execute();
    const notes = await w.learner.get(`${path(w.bankId, w.ready)}/notes`);
    expect(notes.statusCode).toBe(200);
    expect((notes.json().notes as { body: string }[]).map((n) => n.body)).toEqual([
      'My own reminder',
    ]);
    const stranger = (await registeredBrowser(suite.app())).browser;
    expect((await stranger.get(`${path(w.bankId, w.ready)}/notes`)).statusCode).toBe(404);
  });

  it('serves the shown pictures and refuses an unplaced or another question’s', async () => {
    expect((await picture(w.learner, w.pictures.question)).statusCode).toBe(200);
    expect((await picture(w.learner, w.pictures.option)).statusCode).toBe(200);
    expect((await picture(w.learner, w.pictures.explanation)).statusCode).toBe(200);
    expect((await picture(w.learner, w.pictures.unplaced)).statusCode).toBe(404);
    expect((await picture(w.learner, w.pictures.elsewhere)).statusCode).toBe(404);
    expect((await picture(w.learner, 'not-an-id')).statusCode).toBe(404);
  });
});

describe('who may not read it (SHR-02, SHR-03)', () => {
  it('refuses a held question, a substituted bank, bad ids and the owner’s own route', async () => {
    expect((await read(w.learner, w.held)).statusCode).toBe(404);
    expect((await read(w.learner, randomUUID())).statusCode).toBe(404);
    expect((await read(w.learner, w.ready, randomUUID())).statusCode).toBe(404);
    expect((await read(w.learner, 'nope', 'nope')).statusCode).toBe(404);
    expect((await read(w.owner)).statusCode).toBe(404);
  });

  it('refuses a stranger, for the question and its pictures', async () => {
    const stranger = (await registeredBrowser(suite.app())).browser;
    expect((await read(stranger)).statusCode).toBe(404);
    expect((await picture(stranger, w.pictures.question)).statusCode).toBe(404);
  });
});

describe('the invitation’s limits (BE-23, SHR-03)', () => {
  it('keeps to the invited edition years', async () => {
    const owner = w.owner;
    const [old = ''] = await suite.seed(owner, w.bankId, [{ stem: 'Old book?' }]);
    const [fresh = ''] = await suite.seed(owner, w.bankId, [{ stem: 'New book?' }]);
    const setYear = async (id: string, year: number) => {
      const { source_id } = await db()
        .selectFrom('question')
        .select('source_id')
        .where('id', '=', id)
        .executeTakeFirstOrThrow();
      await db()
        .updateTable('source')
        .set({ edition_year: year })
        .where('id', '=', source_id)
        .execute();
    };
    await setYear(old, 2020);
    await setYear(fresh, 2024);
    const invite = { bankIds: [w.bankId], years: [2024] };
    const { learner } = await acceptedLearner(suite.app(), owner, invite);
    expect((await read(learner, fresh)).statusCode).toBe(200);
    expect((await read(learner, old)).statusCode).toBe(404);
  });

  it('ends with the invitation: revoked is not-found', async () => {
    const { owner, bankId, ids, learner, inviteId, code } = await invitedLearner(suite, {
      count: 1,
    });
    const first = ids[0] ?? '';
    const shown = await storeFigure(db(), first, { placement: 'question' });
    await acceptInvite(learner, inviteId, code);
    expect((await read(learner, first, bankId)).statusCode).toBe(200);
    await owner.post(`/api/study/invites/${inviteId}/revoke`);
    expect((await read(learner, first, bankId)).statusCode).toBe(404);
    const after = await learner.get(`${path(bankId, first)}/pictures/${shown}`);
    expect(after.statusCode).toBe(404);
  });
});
