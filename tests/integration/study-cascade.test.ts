import { beforeAll, describe, expect, it } from 'vitest';
import { ownerWithBank, registeredBrowser, type createClient } from '../support/client.js';
import { useAiSuite } from '../support/ai-suite.js';
import { acceptInvite } from '../support/invites.js';
import { makeTags, mcq, seedBooks, tagQuestion } from '../support/study-library.js';

// FLT-01 (D8, DF-22, DF-23): the study filters are one server-owned cascade. Edition years,
// books, exam years, systems and topics are each offered and counted from the picks above them,
// the session kind and the learner's own marks; the pool, the preview and the session agree.
// Incident C: picking 2024 offers only the 2024 book, and a 2022 book pick never widens.
const suite = useAiSuite();
const { app } = suite;
type Browser = ReturnType<typeof createClient>;
let w: Awaited<ReturnType<typeof build>>;

async function build() {
  const { owner, bankId } = await ownerWithBank(app());
  const books = await seedBooks(suite, owner, bankId, {
    'PREP 2022': { year: 2022, questions: [mcq('Heart A?'), mcq('Lung A?')] },
    'PREP 2024': { year: 2024, questions: [mcq('Heart B?'), mcq('Kidney B?')] },
    Notes: { year: null, questions: [mcq('Undated?')] },
  });
  const [h22 = '', l22 = ''] = books['PREP 2022']?.ids ?? [];
  const [h24 = '', k24 = ''] = books['PREP 2024']?.ids ?? [];
  const tags = await makeTags(owner, ['Cardiology', 'Heart failure', 'Asthma']);
  const tag = (name: string) => tags[name] ?? '';
  await owner.patch(`/api/tags/${tag('Cardiology')}`, { kind: 'system', parentIds: [] });
  await tagQuestion(owner, h22, [tag('Cardiology'), tag('Heart failure')]);
  await tagQuestion(owner, h24, [tag('Cardiology')]);
  await tagQuestion(owner, l22, [tag('Asthma')]);
  const version = (await owner.get(`/api/questions/${h22}`)).json().version as number;
  await owner.patch(`/api/questions/${h22}`, { expectedVersion: version, examYear: 2019 });
  const src = (name: string) => books[name]?.sourceId ?? '';
  return { owner, bankId, src, tags, ids: { h22, l22, h24, k24 } };
}

beforeAll(async () => {
  w = await build();
});

const facetsOf = async (browser: Browser, scope: object = {}, kind?: string) => {
  const answer = await browser.post('/api/study/facets', {
    scope: { bankIds: [w.bankId], ...scope },
    ...(kind ? { kind } : {}),
  });
  expect(answer.statusCode).toBe(200);
  return answer.json();
};
const available = async (browser: Browser, scope: object, kind = 'random') => {
  const answer = await browser.post('/api/study/preview', {
    scope: { bankIds: [w.bankId], ...scope },
    kind,
  });
  expect(answer.statusCode).toBe(200);
  return answer.json().available as number;
};
type Book = { id: string; fileName: string; editionYear: number | null; questions: number };
const bookNames = (facets: { books: Book[] }) => facets.books.map((b) => b.fileName).sort();
const tagCount = (facets: { tags: { id: string; questions: number }[] }, id: string | undefined) =>
  facets.tags.find((t) => t.id === id)?.questions ?? 0;

describe('edition years and books (Incident C, FLT-05)', () => {
  it('offers every edition year, and only the 2024 book once 2024 is picked', async () => {
    const all = await facetsOf(w.owner);
    expect(all.editionYears).toEqual(
      expect.arrayContaining([
        { year: 2022, questions: 2 },
        { year: 2024, questions: 2 },
        { year: null, questions: 1 },
      ]),
    );
    expect(bookNames(all)).toEqual(['Notes.pdf', 'PREP 2022.pdf', 'PREP 2024.pdf']);
    const in2024 = await facetsOf(w.owner, { editionYears: [2024] });
    expect(bookNames(in2024)).toEqual(['PREP 2024.pdf']);
    expect(in2024.editionYears.length).toBe(3);
  });

  it('counts the years on the server and never widens a stale book pick', async () => {
    expect(await available(w.owner, { editionYears: [2024] })).toBe(2);
    expect(await available(w.owner, { editionYears: [null] })).toBe(1);
    expect(await available(w.owner, { editionYears: [2022, 2024] })).toBe(4);
    const stale = { editionYears: [2024], sourceIds: [w.src('PREP 2022')] };
    expect(await available(w.owner, stale)).toBe(0);
    expect(bookNames(await facetsOf(w.owner, stale))).toEqual(['PREP 2024.pdf']);
  });

  it('refuses a year out of range', async () => {
    const bad = await w.owner.post('/api/study/facets', {
      scope: { bankIds: [w.bankId], editionYears: [12] },
    });
    expect(bad.statusCode).toBe(400);
  });
});

describe('exam years (D8)', () => {
  it('is a dimension apart from the edition year, offered only where questions have one', async () => {
    expect((await facetsOf(w.owner)).examYears).toEqual([{ year: 2019, questions: 1 }]);
    expect((await facetsOf(w.owner, { editionYears: [2024] })).examYears).toEqual([]);
    expect(await available(w.owner, { examYears: [2019] })).toBe(1);
    expect(await available(w.owner, { examYears: [2019], editionYears: [2024] })).toBe(0);
  });
});

describe('systems and topics below the picks above them (DF-23)', () => {
  it('counts topics within the chosen systems and keeps systems counted above them', async () => {
    const all = await facetsOf(w.owner);
    expect(tagCount(all, w.tags['Asthma'])).toBe(1);
    const cardio = await facetsOf(w.owner, { systemTagIds: [w.tags['Cardiology']] });
    expect(tagCount(cardio, w.tags['Cardiology'])).toBe(2);
    expect(tagCount(cardio, w.tags['Heart failure'])).toBe(1);
    expect(tagCount(cardio, w.tags['Asthma'])).toBe(0);
    expect(cardio.untagged).toBe(0);
    const in2024 = await facetsOf(w.owner, { editionYears: [2024] });
    expect(tagCount(in2024, w.tags['Heart failure'])).toBe(0);
    expect(in2024.untagged).toBe(1);
  });

  it('respects the session kind and the favourites', async () => {
    await w.owner.put(`/api/questions/${w.ids.k24}/mark`, { flagged: true });
    await w.owner.put(`/api/questions/${w.ids.l22}/mark`, { favorite: true });
    const flagged = await facetsOf(w.owner, {}, 'flagged');
    expect(bookNames(flagged)).toEqual(['PREP 2024.pdf']);
    expect(flagged.editionYears).toEqual([{ year: 2024, questions: 1 }]);
    const favourites = await facetsOf(w.owner, { favoritesOnly: true });
    expect(bookNames(favourites)).toEqual(['PREP 2022.pdf']);
    expect(tagCount(favourites, w.tags['Asthma'])).toBe(1);
    expect(tagCount(favourites, w.tags['Cardiology'])).toBe(0);
    const fresh = await facetsOf(w.owner, {}, 'new');
    expect(bookNames(fresh).length).toBe(3);
  });
});

describe('one pool for preview and session (FLT-04)', () => {
  it('starts exactly what the preview counted, and no more', async () => {
    const scope = {
      bankIds: [w.bankId],
      editionYears: [2022],
      systemTagIds: [w.tags['Cardiology']],
    };
    const count = await available(w.owner, scope);
    expect(count).toBe(1);
    const start = (size: number) =>
      w.owner.post('/api/study/sessions', { scope, kind: 'random', size, mode: 'tutor' });
    expect((await start(count)).statusCode).toBe(201);
    expect((await start(count + 1)).json().error).toMatchObject({ code: 'not_enough_questions' });
  });
});

describe('an invited learner (M43)', () => {
  it('sees the cascade on the shared library with its own marks only, and nobody else does', async () => {
    const { browser: learner, payload } = await registeredBrowser(app());
    const stranger = (await registeredBrowser(app())).browser;
    expect(
      (await stranger.post('/api/study/facets', { scope: { bankIds: [w.bankId] } })).statusCode,
    ).toBe(404);
    const sent = await w.owner.post('/api/study/invites', {
      email: payload.email,
      bankIds: [w.bankId],
      years: [2024],
    });
    const { id, code } = sent.json() as { id: string; code: string };
    await acceptInvite(learner, id, code);
    const open = await facetsOf(learner);
    expect(bookNames(open)).toEqual(['PREP 2024.pdf']);
    expect(open.editionYears).toEqual([{ year: 2024, questions: 2 }]);
    expect(bookNames(await facetsOf(learner, {}, 'flagged'))).toEqual([]);
    const asked = await facetsOf(learner, {
      editionYears: [2022],
      sourceIds: [w.src('PREP 2022')],
    });
    expect(asked.books).toEqual([]);
    expect(await available(learner, { sourceIds: [w.src('PREP 2022')] })).toBe(0);
    await w.owner.post(`/api/study/invites/${id}/revoke`);
    const after = await learner.post('/api/study/facets', { scope: { bankIds: [w.bankId] } });
    expect(after.statusCode).toBe(404);
  });
});

describe('a whole library in one scope (no 20-bank limit)', () => {
  it('takes up to 200 banks and refuses more', async () => {
    const { owner, bankId } = await ownerWithBank(app());
    const ids = [bankId];
    for (let i = 0; i < 21; i++)
      ids.push((await owner.post('/api/banks', { name: `B${i}` })).json().id);
    const many = await owner.post('/api/study/facets', { scope: { bankIds: ids } });
    expect(many.statusCode).toBe(200);
    expect((await owner.post('/api/study/books', { bankIds: ids })).statusCode).toBe(200);
    const fake = Array.from(
      { length: 201 },
      (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    );
    expect((await owner.post('/api/study/facets', { scope: { bankIds: fake } })).statusCode).toBe(
      400,
    );
  });
});
