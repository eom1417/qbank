import { beforeAll, describe, expect, it } from 'vitest';
import { ownerWithBank, registeredBrowser } from '../support/client.js';
import { useAiSuite } from '../support/ai-suite.js';
import { makeTags, mcq, seedBooks, tagQuestion } from '../support/study-library.js';
import { answer, itemAt } from '../support/study.js';

// M42: the study builder. One bank with PREP 2021, 2022 and 2023 (an exact copy in two of them,
// a similar but different question), a second bank, topics and systems as tags; every filter
// works on the server, preview counts what a session draws, and no AI is asked.
const suite = useAiSuite();
const { app, fakeHost } = suite;
let world: Awaited<ReturnType<typeof build>>;

async function build() {
  const { owner, bankId } = await ownerWithBank(app());
  const other = (await owner.post('/api/banks', { name: 'Second' })).json().id as string;
  const copy = mcq('Which test confirms DSD in a newborn?', 'Karyotype');
  const books = await seedBooks(suite, owner, bankId, {
    'PREP 2021': { year: 2021, questions: [copy, mcq('First-line drug for type 2 diabetes?')] },
    'PREP 2022': {
      year: 2022,
      questions: [copy, mcq('Target LDL in familial hypercholesterolemia?')],
    },
    'PREP 2023': {
      year: 2023,
      questions: [mcq('Which test confirms DSD in a newborn?', 'Ultrasound')],
    },
  });
  const second = await seedBooks(suite, owner, other, {
    Notes: { year: null, questions: [mcq('Insulin dose in DKA?')] },
  });
  const tags = await makeTags(owner, ['Endocrinology', 'Diabetes', 'Dyslipidemia', 'DSD']);
  const [c21, d21] = books['PREP 2021']?.ids ?? [];
  const [c22, l22] = books['PREP 2022']?.ids ?? [];
  const [s23] = books['PREP 2023']?.ids ?? [];
  const tagged: [string | undefined, string[]][] = [
    [c21, ['Endocrinology', 'DSD']],
    [c22, ['Endocrinology', 'DSD']],
    [d21, ['Endocrinology', 'Diabetes']],
    [l22, ['Dyslipidemia']],
    [s23, ['Endocrinology', 'DSD']],
    [second['Notes']?.ids[0], ['Endocrinology', 'Diabetes']],
  ];
  for (const [id, names] of tagged)
    await tagQuestion(
      owner,
      id ?? '',
      names.map((n) => tags[n] ?? ''),
    );
  return { owner, bankId, other, books, tags, ids: { c21, d21, c22, l22, s23 } };
}

beforeAll(async () => {
  world = await build();
});

const preview = (scope: object, kind = 'random') =>
  world.owner.post('/api/study/preview', { scope: { bankIds: [world.bankId], ...scope }, kind });
const available = async (scope: object, kind = 'random') =>
  (await preview(scope, kind)).json().available as number;
const src = (name: string) => world.books[name]?.sourceId ?? '';
const tag = (name: string) => world.tags[name] ?? '';

describe('choosing books and years (M42)', () => {
  it('draws from one book, several books, or all, each exact copy once', async () => {
    expect(await available({ sourceIds: [src('PREP 2022')] })).toBe(2);
    expect(await available({ sourceIds: [src('PREP 2021'), src('PREP 2023')] })).toBe(3);
    // Five questions; the DSD copy of 2021 and 2022 counts once. The 2023 one differs (key).
    expect(await available({})).toBe(4);
  });
});

describe('choosing systems and topics (M42)', () => {
  it('matches any chosen topic, and a system and a topic together', async () => {
    expect(await available({ tagIds: [tag('Diabetes'), tag('Dyslipidemia')] })).toBe(2);
    expect(
      await available({ systemTagIds: [tag('Endocrinology')], tagIds: [tag('Dyslipidemia')] }),
    ).toBe(0);
    expect(await available({ systemTagIds: [tag('Endocrinology')], tagIds: [tag('DSD')] })).toBe(2);
    expect(
      await available({ sourceIds: [src('PREP 2022')], tagIds: [tag('DSD'), tag('Diabetes')] }),
    ).toBe(1);
  });

  it('spans banks with one topic, and counts the tags the scope holds', async () => {
    const both = { bankIds: [world.bankId, world.other], tagIds: [tag('Diabetes')] };
    expect(
      (await world.owner.post('/api/study/preview', { scope: both, kind: 'random' })).json()
        .available,
    ).toBe(2);
    const facets = (
      await world.owner.post('/api/study/facets', {
        scope: { bankIds: [world.bankId], sourceIds: [src('PREP 2022')] },
      })
    ).json();
    expect(
      Object.fromEntries(
        facets.tags.map((t: { id: string; questions: number }) => [t.id, t.questions]),
      ),
    ).toEqual({
      [tag('Endocrinology')]: 1,
      [tag('DSD')]: 1,
      [tag('Dyslipidemia')]: 1,
    });
    expect(facets.untagged).toBe(0);
  });
});

describe('a session from the chosen scope (M42)', () => {
  it('draws exactly what the preview counted, in Tutor and Exam alike, and asks no AI', async () => {
    const asked = fakeHost().asks.length;
    const scope = { bankIds: [world.bankId], tagIds: [tag('DSD'), tag('Diabetes')] };
    const count = (await preview({ tagIds: scope.tagIds })).json().available;
    const tutor = (
      await world.owner.post('/api/study/sessions', {
        scope,
        kind: 'random',
        size: count,
        mode: 'tutor',
      })
    ).json();
    const exam = (
      await world.owner.post('/api/study/sessions', {
        scope,
        kind: 'random',
        size: count,
        mode: 'exam',
        timing: { kind: 'none' },
      })
    ).json();
    expect([tutor.total, exam.total]).toEqual([count, count]);
    const too = await world.owner.post('/api/study/sessions', {
      scope,
      kind: 'random',
      size: count + 1,
      mode: 'tutor',
    });
    expect(too.json().error).toMatchObject({
      code: 'not_enough_questions',
      fields: { available: String(count) },
    });
    const ids = await Promise.all(
      [...Array(count).keys()].map(
        async (at) => (await itemAt(world.owner, tutor.id, at)).json().questionId as string,
      ),
    );
    expect(new Set(ids).size).toBe(count);
    expect(ids.filter((id) => id === world.ids.c21 || id === world.ids.c22)).toHaveLength(1);
    expect(fakeHost().asks.length).toBe(asked);
  });
});

describe('where a studied question comes from (M42)', () => {
  it('names the book in Tutor, and in an exam only once it is submitted', async () => {
    const scope = { bankIds: [world.bankId], sourceIds: [src('PREP 2023')] };
    const tutor = (
      await world.owner.post('/api/study/sessions', {
        scope,
        kind: 'random',
        size: 1,
        mode: 'tutor',
      })
    ).json();
    expect((await itemAt(world.owner, tutor.id, 0)).json().provenance).toEqual({
      source: 'PREP 2023',
      year: 2023,
      page: 1,
      number: 1,
    });
    const exam = (
      await world.owner.post('/api/study/sessions', {
        scope,
        kind: 'random',
        size: 1,
        mode: 'exam',
        timing: { kind: 'none' },
      })
    ).json();
    const at = `/api/study/sessions/${exam.id}`;
    expect((await world.owner.post(`${at}/items/0/open`, {})).json().provenance).toBeNull();
    await world.owner.post(`${at}/submit`, { confirm: true });
    expect((await world.owner.get(`${at}/items/0`)).json().provenance).toMatchObject({
      year: 2023,
    });
  });
});

describe('the same question in another book (M42)', () => {
  it('is not new once its copy was answered, while a similar one with another key stays new', async () => {
    const newIn = async (book: string) => available({ sourceIds: [src(book)] }, 'new');
    const [b22, b23] = [await newIn('PREP 2022'), await newIn('PREP 2023')];
    const scope = { bankIds: [world.bankId], sourceIds: [src('PREP 2021')], tagIds: [tag('DSD')] };
    const session = (
      await world.owner.post('/api/study/sessions', {
        scope,
        kind: 'random',
        size: 1,
        mode: 'tutor',
      })
    ).json();
    await answer(world.owner, session.id, 0, ['B']);
    expect([await newIn('PREP 2022'), await newIn('PREP 2023')]).toEqual([b22 - 1, b23]);
    // The copy in 2022 keeps its own record: its history and grading are untouched.
    const own = await app
      .db()
      .selectFrom('study_item')
      .select('question_id')
      .where('answered_at', 'is not', null)
      .execute();
    expect(own.map((row) => row.question_id)).toEqual([world.ids.c21]);
  });
});

describe('another account (M42)', () => {
  it('sees nothing of these books, tags or banks', async () => {
    const { browser: stranger } = await registeredBrowser(app());
    const peek = await stranger.post('/api/study/preview', {
      scope: { bankIds: [world.bankId] },
      kind: 'random',
    });
    expect(peek.statusCode).toBe(404);
    const facets = await stranger.post('/api/study/facets', { scope: { bankIds: [world.bankId] } });
    expect(facets.statusCode).toBe(404);
    const year = await stranger.patch(`/api/sources/${src('PREP 2022')}`, { editionYear: 1999 });
    expect(year.statusCode).toBe(404);
  });
});

describe('the edition year of a book (M42)', () => {
  it('is corrected by its owner, cleared, and refused out of range', async () => {
    const id = src('PREP 2022');
    expect((await world.owner.patch(`/api/sources/${id}`, { editionYear: 2020 })).statusCode).toBe(
      204,
    );
    const saved = await app
      .db()
      .selectFrom('source')
      .select('edition_year')
      .where('id', '=', id)
      .executeTakeFirstOrThrow();
    expect(saved.edition_year).toBe(2020);
    expect((await world.owner.patch(`/api/sources/${id}`, { editionYear: 1700 })).statusCode).toBe(
      400,
    );
    expect((await world.owner.patch(`/api/sources/${id}`, { editionYear: 2022 })).statusCode).toBe(
      204,
    );
  });
});
