import { describe, expect, it } from 'vitest';
import type { createClient } from '../support/client.js';
import { acceptInvite, invitedLearner } from '../support/invites.js';
import { useReviewSuite } from '../support/questions.js';
import { makeTags, tagQuestion } from '../support/study-library.js';

// M50 (plan §10–11): system → main category → optional subtopic. A chosen category is a branch
// (the category, narrowed by its own chosen subtopics); branches and the ungrouped topics are a
// union, systems are AND, and a question is one row whatever branches it meets. Old scopes keep
// their meaning, and a shared library filters the same way.

type Browser = ReturnType<typeof createClient>;
const suite = useReviewSuite();

const NAMES = [
  'Endocrinology',
  'Cardiology',
  'Disorders of Sexual Development',
  'Adrenal Disorders',
  'CAH',
  'Diabetes Mellitus',
  'MODY',
  'Heart failure',
];

async function build() {
  const { owner, bankId, ids, learner, inviteId, code } = await invitedLearner(suite, {
    count: 6,
  });
  const tag = await makeTags(owner, NAMES);
  const on = (at: number, names: string[]) =>
    tagQuestion(
      owner,
      ids[at] ?? '',
      names.map((name) => tag[name] ?? ''),
    );
  const dsd = 'Disorders of Sexual Development';
  await on(0, ['Endocrinology', dsd]);
  await on(1, ['Endocrinology', dsd, 'Adrenal Disorders', 'CAH']);
  await on(2, ['Endocrinology', 'Diabetes Mellitus', 'MODY']);
  await on(3, ['Endocrinology', 'Diabetes Mellitus']);
  await on(4, ['Endocrinology', 'Adrenal Disorders']);
  await on(5, ['Cardiology', 'Heart failure']);
  return { owner, bankId, tag, dsd: tag[dsd] ?? '', learner, inviteId, code };
}

const available = async (browser: Browser, scope: Record<string, unknown>) => {
  const reply = await browser.post('/api/study/preview', { scope, kind: 'random' });
  expect(reply.statusCode).toBe(200);
  return reply.json().available as number;
};

describe('study by main category and subtopic (M50)', () => {
  it('filters examples A to D by branch, each question once', async () => {
    const { owner, bankId, tag, dsd } = await build();
    const scope = (more: Record<string, unknown>) => ({ bankIds: [bankId], ...more });
    const endocrine = [tag['Endocrinology'] ?? ''];
    const branchA = { systemTagIds: endocrine, categories: [{ categoryId: dsd }] };
    expect(await available(owner, scope(branchA))).toBe(2);
    const diabetes = tag['Diabetes Mellitus'] ?? '';
    const mody = [{ categoryId: diabetes, subtopicIds: [tag['MODY'] ?? ''] }];
    expect(await available(owner, scope({ categories: mody }))).toBe(1);
    const adrenal = tag['Adrenal Disorders'] ?? '';
    const both = [{ categoryId: dsd }, { categoryId: adrenal }];
    expect(await available(owner, scope({ categories: both }))).toBe(3);
    const cah = { categoryId: dsd, subtopicIds: [tag['CAH'] ?? ''] };
    const mixed = [cah, { categoryId: diabetes }];
    expect(await available(owner, scope({ categories: mixed }))).toBe(3);
    const withTopic = { categories: [{ categoryId: diabetes }], tagIds: [tag['Heart failure']] };
    expect(await available(owner, scope(withTopic))).toBe(3);
  });

  it('keeps an old scope of tag ids meaning what it meant', async () => {
    const { owner, bankId, tag, dsd } = await build();
    expect(await available(owner, { bankIds: [bankId], tagIds: [dsd] })).toBe(2);
    const systems = { systemTagIds: [tag['Endocrinology']], tagIds: [tag['Heart failure']] };
    expect(await available(owner, { bankIds: [bankId], ...systems })).toBe(0);
    expect(await available(owner, { bankIds: [bankId] })).toBe(6);
  });

  it('refuses a malformed category branch', async () => {
    const { owner, bankId } = await build();
    const scope = { bankIds: [bankId], categories: [{ categoryId: 'not-an-id' }] };
    const reply = await owner.post('/api/study/preview', { scope, kind: 'random' });
    expect(reply.statusCode).toBe(400);
  });
});

type Facet = { id: string; kind: string | null; parentIds: string[] };

/** The owner gives a classification its level and parents (M51: names alone place nothing). */
const place = (owner: Browser, id: string | undefined, kind: string, parentIds: string[] = []) =>
  owner.patch(`/api/tags/${id}`, { kind, parentIds });

describe('the filter choices by kind and parent (M51)', () => {
  it('places nothing by its name alone: every tag is ungrouped until the owner places it', async () => {
    const { owner, bankId } = await build();
    const facets = (await owner.post('/api/study/facets', { scope: { bankIds: [bankId] } })).json();
    expect(facets.tags.length).toBe(NAMES.length);
    for (const facet of facets.tags as Facet[])
      expect(facet).toMatchObject({ kind: null, parentIds: [] });
  });

  it('shows the levels and parents the owner gave, a subtopic under two categories', async () => {
    const { owner, bankId, tag, dsd } = await build();
    const endocrine = tag['Endocrinology'] ?? '';
    expect((await place(owner, endocrine, 'system')).statusCode).toBe(204);
    await place(owner, dsd, 'category', [endocrine]);
    await place(owner, tag['Adrenal Disorders'], 'category', [endocrine]);
    await place(owner, tag['CAH'], 'subtopic', [dsd, tag['Adrenal Disorders'] ?? '']);
    const facets = (await owner.post('/api/study/facets', { scope: { bankIds: [bankId] } })).json();
    const of = (id: string | undefined) => facets.tags.find((t: Facet) => t.id === id) as Facet;
    expect(of(endocrine)).toMatchObject({ kind: 'system', parentIds: [] });
    expect(of(dsd)).toMatchObject({ kind: 'category', parentIds: [endocrine] });
    expect(of(tag['CAH']).kind).toBe('subtopic');
    expect(of(tag['CAH']).parentIds.sort()).toEqual([dsd, tag['Adrenal Disorders']].sort());
    expect(of(tag['Heart failure'])).toMatchObject({ kind: null, parentIds: [] });
  });
});

describe('a shared library by category (M50, M43)', () => {
  it('filters the owner’s library the same way for an invited learner, and not before', async () => {
    const { bankId, dsd, learner, inviteId, code } = await build();
    const scope = { bankIds: [bankId], categories: [{ categoryId: dsd }] };
    const before = await learner.post('/api/study/preview', { scope, kind: 'random' });
    expect(before.statusCode).toBe(404);
    await acceptInvite(learner, inviteId, code);
    expect(await available(learner, scope)).toBe(2);
  });
});
