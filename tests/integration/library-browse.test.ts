import { describe, expect, it } from 'vitest';
import { ownerWithBank, registeredBrowser, type createClient } from '../support/client.js';
import { useAiSuite } from '../support/ai-suite.js';
import { answer, startTutor } from '../support/study.js';
import { makeTags, mcq, seedBooks, tagQuestion } from '../support/study-library.js';

// The question browser (S-07, FR-17): every filter is the server's, the count is the server's
// (never a capped page length), pages are bounded, and the place filters combine as the study
// scope does: banks, books and status narrow together; systems are any-of; category branches
// are a union and a question is one row whatever branches it meets.

type Browser = ReturnType<typeof createClient>;
const suite = useAiSuite();

const browse = async (browser: Browser, body: Record<string, unknown>) => {
  const reply = await browser.post('/api/search/browse', body);
  expect(reply.statusCode).toBe(200);
  return reply.json() as { total: number; results: Record<string, unknown>[] };
};

/** The id at a place in a list (tests know it is there). */
const at = (list: readonly string[] | undefined, i: number) => list?.[i] ?? '';

async function library() {
  const { owner, bankId } = await ownerWithBank(suite.app());
  const books = await seedBooks(suite, owner, bankId, {
    Harrison: { year: 2022, questions: [mcq('Alpha one?'), mcq('Alpha two?'), mcq('Alpha 3?')] },
    Kumar: { year: 2018, questions: [mcq('Beta one?'), mcq('Beta two?')] },
  });
  await suite.seeded(owner, bankId, [{ stem: 'Held one?', status: 'needs_review' }]);
  const tag = await makeTags(owner, ['Cardio', 'Renal', 'Valves', 'Failure']);
  const names = (...list: string[]) => list.map((name) => tag[name] ?? '');
  const harrison = books['Harrison']?.ids;
  const [a1, a2, a3] = [at(harrison, 0), at(harrison, 1), at(harrison, 2)];
  const b1 = at(books['Kumar']?.ids, 0);
  await tagQuestion(owner, a1, names('Cardio', 'Valves'));
  await tagQuestion(owner, a2, names('Cardio', 'Valves', 'Failure'));
  await tagQuestion(owner, a3, names('Renal'));
  await tagQuestion(owner, b1, names('Cardio', 'Failure'));
  return { owner, bankId, books, tag, a1, a2, a3, b1 };
}

describe('question browser (S-07, FR-17-001, FR-17-006)', () => {
  it('combines bank, book and status; systems any-of; branches unite each question once', async () => {
    const { owner, bankId, books, tag } = await library();
    const scope = (more: Record<string, unknown>) => ({ scope: { bankIds: [bankId], ...more } });
    expect((await browse(owner, scope({}))).total).toBe(6);
    expect((await browse(owner, { ...scope({}), status: 'ready' })).total).toBe(5);
    expect((await browse(owner, { ...scope({}), status: 'held' })).total).toBe(1);
    const kumar = [books['Kumar']?.sourceId];
    expect((await browse(owner, scope({ sourceIds: kumar }))).total).toBe(2);
    const systems = { systemTagIds: [tag['Cardio'], tag['Renal']] };
    expect((await browse(owner, scope(systems))).total).toBe(4);
    const branches = [{ categoryId: tag['Valves'] }, { categoryId: tag['Failure'] }];
    expect((await browse(owner, scope({ categories: branches }))).total).toBe(3);
    const narrowed = { categories: branches, sourceIds: kumar };
    expect((await browse(owner, scope(narrowed))).total).toBe(1);
  });
});

describe('question browser count and pages (S-07)', () => {
  it('counts exactly what the study pool selects for the same scope', async () => {
    const { owner, bankId, tag } = await library();
    const scope = { bankIds: [bankId], systemTagIds: [tag['Cardio']] };
    const preview = await owner.post('/api/study/preview', { scope, kind: 'random' });
    const found = await browse(owner, { scope, status: 'ready' });
    expect(found.total).toBe(preview.json().available);
  });

  it('pages without losing the total, and refuses an unbounded page', async () => {
    const { owner, bankId } = await library();
    const first = await browse(owner, { scope: { bankIds: [bankId] }, limit: 4, offset: 0 });
    const second = await browse(owner, { scope: { bankIds: [bankId] }, limit: 4, offset: 4 });
    expect(first.total).toBe(6);
    expect(second.total).toBe(6);
    expect(first.results).toHaveLength(4);
    expect(second.results).toHaveLength(2);
    const ids = [...first.results, ...second.results].map((r) => r['id']);
    expect(new Set(ids).size).toBe(6);
    const huge = await owner.post('/api/search/browse', {
      scope: { bankIds: [bankId] },
      limit: 5000,
    });
    expect(huge.statusCode).toBe(400);
  });
});

describe('question browser rows and history (S-07)', () => {
  it('shows each row with its book, edition year, classification, status and own marks', async () => {
    const { owner, bankId, a2, tag } = await library();
    await owner.put(`/api/questions/${a2}/mark`, { flagged: true });
    await owner.post(`/api/questions/${a2}/notes`, { body: 'Remember the murmur', labels: [] });
    const found = await browse(owner, { scope: { bankIds: [bankId] }, q: 'Alpha two' });
    expect(found.total).toBe(1);
    expect(found.results[0]).toMatchObject({
      id: a2,
      book: 'Harrison',
      year: 2022,
      status: 'eligible',
      flagged: true,
      favorite: false,
      noted: true,
    });
    expect(found.results[0]?.['tagIds']).toEqual(
      expect.arrayContaining([tag['Cardio'], tag['Valves'], tag['Failure']]),
    );
    const numbered = await browse(owner, { scope: { bankIds: [bankId] }, q: '1' });
    expect(numbered.results.map((r) => r['number'])).toEqual([1, 1, 1]);
    const noted = await browse(owner, {
      scope: { bankIds: [bankId], flaggedOnly: true },
      noted: true,
    });
    expect(noted.results.map((r) => r['id'])).toEqual([a2]);
  });
});

describe('question browser history and access (S-07, FR-17-006)', () => {
  it('filters by the learner’s own history: last answer wrong, never studied', async () => {
    const { owner, bankId } = await ownerWithBank(suite.app());
    await suite.seeded(owner, bankId, [{ stem: 'One?' }, { stem: 'Two?' }, { stem: 'Three?' }]);
    const session = await startTutor(owner, bankId, 2, 'random');
    await answer(owner, session, 0, ['A']);
    await answer(owner, session, 1, ['B']);
    const scope = { bankIds: [bankId] };
    expect((await browse(owner, { scope, history: 'incorrect' })).total).toBe(1);
    expect((await browse(owner, { scope, history: 'never' })).total).toBe(1);
    const weakest = await browse(owner, { scope, sort: 'last' });
    const first = await owner.get(`/api/study/sessions/${session}/items/0`);
    expect(weakest.results[0]?.['id']).toBe(first.json().questionId);
  });

  it("refuses another account's bank with the neutral not-found", async () => {
    const { bankId } = await library();
    const { browser: stranger } = await registeredBrowser(suite.app());
    const reply = await stranger.post('/api/search/browse', { scope: { bankIds: [bankId] } });
    expect(reply.statusCode).toBe(404);
  });
});

describe('study chosen questions and read own marks (BE-14, S-08)', () => {
  it('starts a session from exactly the chosen questions of the scope', async () => {
    const { owner, bankId, a1, b1 } = await library();
    const reply = await owner.post('/api/study/sessions', {
      scope: { bankIds: [bankId], questionIds: [a1, b1] },
      kind: 'random',
      size: 2,
      mode: 'tutor',
    });
    expect(reply.statusCode).toBe(201);
    const id = reply.json().id as string;
    const asked = [];
    for (const p of [0, 1])
      asked.push((await owner.get(`/api/study/sessions/${id}/items/${p}`)).json().questionId);
    expect(asked.sort()).toEqual([a1, b1].sort());
    expect((await owner.get(`/api/study/sessions/${id}/items/2`)).statusCode).not.toBe(200);
  });
});

describe('own marks on a question (S-08)', () => {
  it('reads the owner’s flag and favourite on a question, and refuses a stranger', async () => {
    const { owner, a1 } = await library();
    expect((await owner.get(`/api/questions/${a1}/mark`)).json()).toEqual({
      flagged: false,
      favorite: false,
    });
    await owner.put(`/api/questions/${a1}/mark`, { favorite: true });
    expect((await owner.get(`/api/questions/${a1}/mark`)).json()).toEqual({
      flagged: false,
      favorite: true,
    });
    const { browser: stranger } = await registeredBrowser(suite.app());
    expect((await stranger.get(`/api/questions/${a1}/mark`)).statusCode).toBe(404);
  });
});

describe('flag chosen questions at once (S-07 bulk bar)', () => {
  it('flags every chosen question of the owner, and changes nothing when one is not theirs', async () => {
    const { owner, bankId, a1, b1 } = await library();
    const reply = await owner.post('/api/questions/marks', {
      questionIds: [a1, b1],
      flagged: true,
    });
    expect(reply.statusCode).toBe(200);
    expect(reply.json()).toEqual({ changed: 2 });
    const flagged = await browse(owner, { scope: { bankIds: [bankId], flaggedOnly: true } });
    expect(flagged.total).toBe(2);
    const other = await library();
    const mixed = await other.owner.post('/api/questions/marks', {
      questionIds: [other.a1, a1],
      flagged: true,
    });
    expect(mixed.statusCode).toBe(404);
    const scope = { bankIds: [other.bankId], flaggedOnly: true };
    expect((await browse(other.owner, { scope })).total).toBe(0);
  });
});
