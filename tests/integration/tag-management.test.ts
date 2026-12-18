import { describe, expect, it } from 'vitest';
import { ownerWithBank, registeredBrowser } from '../support/client.js';
import { useAiSuite } from '../support/ai-suite.js';
import { makeTags, mcq, tagQuestion } from '../support/study-library.js';

// M51: the owner manages the classifications by hand: level, parents (several), other names,
// merge, many questions at once. Never another account's tag or question, and never a cycle.
const { app, seeded } = useAiSuite();

type Browser = Awaited<ReturnType<typeof ownerWithBank>>['owner'];
const tagOf = async (owner: Browser, id: string | undefined) =>
  ((await owner.get('/api/tags')).json().tags as { id: string; parentIds: string[] }[]).find(
    (tag) => tag.id === id,
  );
const questionTagIds = async (owner: Browser, id: string | undefined) =>
  ((await owner.get(`/api/questions/${id}`)).json().tags as { id: string }[]).map((t) => t.id);

describe('classification by hand (M51)', () => {
  it('creates with a level and parents, renames, and keeps other names', async () => {
    const { owner } = await ownerWithBank(app());
    const tag = await makeTags(owner, ['Contracts', 'Torts']);
    const created = await owner.post('/api/tags', {
      ...{ name: 'Damages', kind: 'subtopic' },
      parentIds: [tag['Contracts'], tag['Torts']],
    });
    expect(created.statusCode).toBe(201);
    const id = created.json().id as string;
    const renamed = { name: 'Remedies', aliases: ['Damages', 'damages'] };
    expect((await owner.patch(`/api/tags/${id}`, renamed)).statusCode).toBe(204);
    const saved = await tagOf(owner, id);
    expect(saved).toMatchObject({ name: 'Remedies', kind: 'subtopic', aliases: ['Damages'] });
    expect(saved?.parentIds.sort()).toEqual([tag['Contracts'], tag['Torts']].sort());
  });
});

describe('classification refusals (M51)', () => {
  it('refuses a cycle and a parent of another account', async () => {
    const { owner } = await ownerWithBank(app());
    const tag = await makeTags(owner, ['A', 'B', 'C']);
    await owner.patch(`/api/tags/${tag['B']}`, { parentIds: [tag['A']] });
    await owner.patch(`/api/tags/${tag['C']}`, { parentIds: [tag['B']] });
    const cycle = await owner.patch(`/api/tags/${tag['A']}`, { parentIds: [tag['C']] });
    expect(cycle.statusCode).toBe(400);
    const self = await owner.patch(`/api/tags/${tag['A']}`, { parentIds: [tag['A']] });
    expect(self.statusCode).toBe(400);
    const { browser: stranger } = await registeredBrowser(app());
    const theirs = (await stranger.post('/api/tags', { name: 'Theirs' })).json().id as string;
    expect((await owner.patch(`/api/tags/${tag['A']}`, { parentIds: [theirs] })).statusCode).toBe(
      400,
    );
    expect((await owner.post('/api/tags', { name: 'D', parentIds: [theirs] })).statusCode).toBe(
      400,
    );
    expect((await stranger.patch(`/api/tags/${tag['A']}`, { name: 'Mine' })).statusCode).toBe(404);
    expect((await tagOf(owner, tag['A']))?.parentIds).toEqual([]);
  });
});

describe('classifications on many questions (M51)', () => {
  it('assigns and removes many questions at once, only the owner’s', async () => {
    const { owner, bankId } = await ownerWithBank(app());
    const { ids } = await seeded(owner, bankId, [mcq('One?'), mcq('Two?'), mcq('Three?')]);
    const other = await ownerWithBank(app());
    const foreign = await seeded(other.owner, other.bankId, [mcq('Theirs?')]);
    const tag = await makeTags(owner, ['Beams']);
    const add = await owner.post(`/api/tags/${tag['Beams']}/questions`, {
      add: [...ids, ...foreign.ids],
    });
    expect(add.json()).toMatchObject({ added: 3 });
    expect(await questionTagIds(other.owner, foreign.ids[0])).toEqual([]);
    const remove = await owner.post(`/api/tags/${tag['Beams']}/questions`, { remove: [ids[0]] });
    expect(remove.json()).toMatchObject({ removed: 1 });
    expect(await questionTagIds(owner, ids[0])).toEqual([]);
    expect(await questionTagIds(owner, ids[1])).toEqual([tag['Beams']]);
    const theirs = await other.owner.post(`/api/tags/${tag['Beams']}/questions`, {
      add: foreign.ids,
    });
    expect(theirs.statusCode).toBe(404);
  });
});

describe('merging classifications (M51)', () => {
  it('merges two classifications: links kept once, old name an alias, saved scope rewritten', async () => {
    const { owner, bankId } = await ownerWithBank(app());
    const { ids } = await seeded(owner, bankId, [mcq('One?'), mcq('Two?')]);
    const tag = await makeTags(owner, ['Heart', 'Cardiac']);
    await tagQuestion(owner, ids[0] ?? '', [tag['Heart'] ?? '', tag['Cardiac'] ?? '']);
    await tagQuestion(owner, ids[1] ?? '', [tag['Cardiac'] ?? '']);
    const scope = { bankIds: [bankId], tagIds: [tag['Cardiac']] };
    const started = await owner.post('/api/study/sessions', {
      ...{ scope, kind: 'random', size: 2, mode: 'tutor' },
    });
    expect(started.statusCode).toBe(201);
    const merged = await owner.post(`/api/tags/${tag['Cardiac']}/merge`, { intoId: tag['Heart'] });
    expect(merged.statusCode).toBe(204);
    expect(await tagOf(owner, tag['Cardiac'])).toBeUndefined();
    expect(await tagOf(owner, tag['Heart'])).toMatchObject({ aliases: ['Cardiac'] });
    expect(await questionTagIds(owner, ids[0])).toEqual([tag['Heart']]);
    expect(await questionTagIds(owner, ids[1])).toEqual([tag['Heart']]);
    const row = await app
      .db()
      .selectFrom('study_session')
      .select('scope')
      .where('id', '=', started.json().id)
      .executeTakeFirstOrThrow();
    expect(JSON.stringify(row.scope)).toContain(tag['Heart']);
    expect(JSON.stringify(row.scope)).not.toContain(tag['Cardiac']);
    const self = await owner.post(`/api/tags/${tag['Heart']}/merge`, { intoId: tag['Heart'] });
    expect(self.statusCode).toBe(404);
  });
});
