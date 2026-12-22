import { beforeAll, describe, expect, it } from 'vitest';
import { acceptInvite } from '../support/invites.js';
import { mcq, seedBooks } from '../support/study-library.js';
import { useAiSuite } from '../support/ai-suite.js';
import { ownerWithBank, registeredBrowser } from '../support/client.js';

// M43 (DEC-51, SHR-02): a learner browses a library shared with it read-only, within its
// invitation (banks and edition years): studiable questions only, with its own marks; never
// another library, after revocation, through a substituted id, or the owner's own actions.
let w: Awaited<ReturnType<typeof build>>;
const suite = useAiSuite();
const { app } = suite;
/** A signed-in client, as the helpers make them. */
type Browser = Awaited<ReturnType<typeof registeredBrowser>>['browser'];

async function build() {
  const { owner, bankId } = await ownerWithBank(app());
  const books = await seedBooks(suite, owner, bankId, {
    'PREP 2022': { year: 2022, questions: [mcq('Old A?'), mcq('Old B?')] },
    'PREP 2024': { year: 2024, questions: [mcq('New A?'), mcq('New B?'), mcq('New held?')] },
  });
  const [n1, n2, held] = books['PREP 2024']?.ids ?? [];
  await app
    .db()
    .updateTable('question')
    .set({ status: 'needs_review' })
    .where('id', '=', held ?? '')
    .execute();
  const unshared = (await owner.post('/api/banks', { name: 'Private' })).json().id as string;
  const { browser: learner, payload } = await registeredBrowser(app());
  const sent = await owner.post('/api/study/invites', {
    email: payload.email,
    bankIds: [bankId],
    years: [2024],
  });
  const { id: inviteId, code } = sent.json() as { id: string; code: string };
  expect((await acceptInvite(learner, inviteId, code)).statusCode).toBe(204);
  const src = (name: string) => books[name]?.sourceId ?? '';
  return { owner, bankId, unshared, learner, inviteId, src, ids: { n1, n2, held } };
}

beforeAll(async () => {
  w = await build();
});

const browse = (browser: Browser, scope: object = {}, rest: object = {}) =>
  browser.post('/api/search/browse', { scope: { bankIds: [w.bankId], ...scope }, ...rest });
const totalOf = async (browser: Browser, scope: object = {}, rest: object = {}) => {
  const answer = await browse(browser, scope, rest);
  expect(answer.statusCode).toBe(200);
  return answer.json().total as number;
};

describe('browsing a library shared with me (M43)', () => {
  it('lists only the studiable questions of the invited years', async () => {
    expect(await totalOf(w.owner)).toBe(5);
    const shared = await browse(w.learner);
    expect(shared.json().total).toBe(2);
    expect((shared.json().results as { book: string }[]).map((r) => r.book)).toEqual([
      'PREP 2024',
      'PREP 2024',
    ]);
    expect(await totalOf(w.learner, {}, { status: 'held' })).toBe(0);
    expect(await totalOf(w.learner, { sourceIds: [w.src('PREP 2022')] })).toBe(0);
    expect(await totalOf(w.learner, { editionYears: [2022] })).toBe(0);
  });

  it('shows the learner its own marks, never the owner’s', async () => {
    await w.owner.put(`/api/questions/${w.ids.n1}/mark`, { flagged: true });
    const rows = (await browse(w.learner)).json().results as { id: string; flagged: boolean }[];
    expect(rows.find((r) => r.id === w.ids.n1)?.flagged).toBe(false);
    expect(await totalOf(w.learner, { flaggedOnly: true })).toBe(0);
    expect(await totalOf(w.owner, { flaggedOnly: true })).toBe(1);
  });
});

describe('what a learner may not reach (SHR-02, SHR-03)', () => {
  it('refuses a stranger and a substituted bank with the neutral not-found', async () => {
    const stranger = (await registeredBrowser(app())).browser;
    expect((await browse(stranger)).statusCode).toBe(404);
    const mixed = await w.learner.post('/api/search/browse', {
      scope: { bankIds: [w.bankId, w.unshared] },
    });
    expect(mixed.statusCode).toBe(404);
    const other = await w.learner.post('/api/search/browse', { scope: { bankIds: [w.unshared] } });
    expect(other.statusCode).toBe(404);
  });

  it('refuses editing, exporting, source files, deletion and resharing', async () => {
    const id = w.ids.n1 ?? '';
    expect((await w.learner.get(`/api/questions/${id}`)).statusCode).toBe(404);
    const edit = await w.learner.patch(`/api/questions/${id}`, {
      expectedVersion: 1,
      examYear: 2020,
    });
    expect(edit.statusCode).toBe(404);
    expect((await w.learner.get(`/api/banks/${w.bankId}/export`)).statusCode).toBe(404);
    expect((await w.learner.get(`/api/banks/${w.bankId}/sources`)).statusCode).toBe(404);
    const remove = await w.learner.delete(`/api/sources/${w.src('PREP 2024')}/original`);
    expect(remove.statusCode).toBe(404);
    const reshare = await w.learner.post('/api/study/invites', {
      email: 'friend@example.test',
      bankIds: [w.bankId],
    });
    expect(reshare.statusCode).toBe(404);
  });

  it('ends browsing when the invitation is revoked', async () => {
    const { owner, bankId } = await ownerWithBank(app());
    await seedBooks(suite, owner, bankId, { Book: { year: 2020, questions: [mcq('Q?')] } });
    const { browser: learner, payload } = await registeredBrowser(app());
    const sent = await owner.post('/api/study/invites', {
      email: payload.email,
      bankIds: [bankId],
    });
    const { id, code } = sent.json() as { id: string; code: string };
    await acceptInvite(learner, id, code);
    const open = await learner.post('/api/search/browse', { scope: { bankIds: [bankId] } });
    expect(open.json().total).toBe(1);
    await owner.post(`/api/study/invites/${id}/revoke`);
    const after = await learner.post('/api/search/browse', { scope: { bankIds: [bankId] } });
    expect(after.statusCode).toBe(404);
  });
});
