import { describe, expect, it } from 'vitest';
import { NO_ENHANCEMENTS } from '../../src/contracts/ai-capabilities.js';
import { ownerWithBank } from '../support/client.js';
import { useAiSuite } from '../support/ai-suite.js';
import { itemAt } from '../support/study.js';

// M51: the classifier's classes become the account's tags. A name already in the library (any
// case) is reused as the owner left it; a new name gets its level and its parent. Studying by a
// tag draws from every bank, each question once.
const { app, seeded, recheckNow, instance } = useAiSuite();
const CLASSIFY = { aiProviderId: instance, enhance: { ...NO_ENHANCEMENTS, classify: true } };

type Browser = Awaited<ReturnType<typeof ownerWithBank>>['owner'];
interface Tag {
  id: string;
  name: string;
  kind: string | null;
  parentIds: string[];
}

const tagsOf = async (owner: Browser) => (await owner.get('/api/tags')).json().tags as Tag[];

/** A question's tags as "name:origin", sorted. */
async function questionTags(owner: Browser, id: string | undefined) {
  const names = new Map((await tagsOf(owner)).map((tag) => [tag.id, tag.name]));
  const tags = (await owner.get(`/api/questions/${id}`)).json().tags as {
    id: string;
    origin: string;
  }[];
  return tags.map((tag) => `${names.get(tag.id)}:${tag.origin}`).sort();
}

/** The owner's "cardiology" is kept as it is; the new names get their level and parent. */
async function expectTree(owner: Browser, mine: string) {
  const tags = await tagsOf(owner);
  const byName = (name: string) => tags.find((tag) => tag.name === name);
  expect(tags.filter((tag) => tag.name.toLowerCase() === 'cardiology')).toHaveLength(1);
  expect(byName('cardiology')).toMatchObject({ id: mine, kind: null, parentIds: [] });
  expect(byName('Heart disease')).toMatchObject({ kind: 'category', parentIds: [mine] });
  const immunology = byName('Immunology');
  expect(immunology).toMatchObject({ kind: 'system', parentIds: [] });
  const allergy = byName('Allergic reactions');
  expect(allergy).toMatchObject({ kind: 'category', parentIds: [immunology?.id] });
  expect(byName('Anaphylaxis')).toMatchObject({ kind: 'subtopic', parentIds: [allergy?.id] });
}

describe('classification from the classifier (M51)', () => {
  it('reuses the owner names, adds levels to new ones, and studies each question once', async () => {
    const { owner, bankId } = await ownerWithBank(app());
    const second = (await owner.post('/api/banks', { name: 'Second' })).json().id as string;
    const mine = (await owner.post('/api/tags', { name: 'cardiology' })).json().id as string;
    const highYield = (await owner.post('/api/tags', { name: 'high-yield' })).json().id as string;
    const both = await seeded(owner, bankId, [
      { stem: 'Anaphylaxis with heart failure: the first drug?' },
    ]);
    const heart = await seeded(owner, second, [{ stem: 'The heart sound of mitral stenosis?' }]);
    const [first] = both.ids;
    const version = (await owner.get(`/api/questions/${first}`)).json().version;
    await owner.patch(`/api/questions/${first}`, { expectedVersion: version, tagIds: [highYield] });
    await recheckNow(owner, both.sourceId, CLASSIFY);
    await recheckNow(owner, heart.sourceId, CLASSIFY);

    await expectTree(owner, mine);
    expect(await questionTags(owner, first)).toEqual([
      'Allergic reactions:suggested',
      'Anaphylaxis:suggested',
      'Heart disease:suggested',
      'Immunology:suggested',
      'cardiology:suggested',
      'high-yield:manual',
    ]);
    expect(await questionTags(owner, heart.ids[0])).toEqual([
      'Heart disease:suggested',
      'cardiology:suggested',
    ]);

    const start = (size: number) =>
      owner.post('/api/study/sessions', {
        scope: { bankIds: [bankId, second], tagIds: [mine] },
        ...{ kind: 'random', size, mode: 'tutor' },
      });
    expect((await start(3)).json().error).toMatchObject({ fields: { available: '2' } });
    const session = (await start(2)).json();
    const stems = await Promise.all(
      [0, 1].map(async (at) => (await itemAt(owner, session.id, at)).json().stem as string),
    );
    expect(new Set(stems).size).toBe(2);
  });
});

describe('the classifier beside the owner (M51)', () => {
  it('keeps a manual tag manual when the classifier names it too', async () => {
    const { owner, bankId } = await ownerWithBank(app());
    const { ids, sourceId } = await seeded(owner, bankId, [{ stem: 'A cardiac murmur?' }]);
    const mine = (await owner.post('/api/tags', { name: 'Heart Disease' })).json().id as string;
    const version = (await owner.get(`/api/questions/${ids[0]}`)).json().version;
    await owner.patch(`/api/questions/${ids[0]}`, { expectedVersion: version, tagIds: [mine] });
    await recheckNow(owner, sourceId, CLASSIFY);
    expect(await questionTags(owner, ids[0])).toEqual([
      'CARDIOLOGY:suggested',
      'Heart Disease:manual',
    ]);
    expect((await tagsOf(owner)).find((tag) => tag.id === mine)).toMatchObject({ kind: null });
  });

  it('adds no tag when classifying is off', async () => {
    const { owner, bankId } = await ownerWithBank(app());
    const { ids, sourceId } = await seeded(owner, bankId, [{ stem: 'A cardiac question?' }]);
    await recheckNow(owner, sourceId, { ...CLASSIFY, enhance: NO_ENHANCEMENTS });
    expect((await owner.get(`/api/questions/${ids[0]}`)).json().tags).toEqual([]);
    expect(await tagsOf(owner)).toEqual([]);
  });
});
