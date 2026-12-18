import { describe, expect, it } from 'vitest';
import { NO_ENHANCEMENTS } from '../../src/contracts/ai-capabilities.js';
import { ownerWithBank } from '../support/client.js';
import { useAiSuite } from '../support/ai-suite.js';
import { itemAt } from '../support/study.js';

// M41 P1: the classifier's labels are the account's tags (one per name, whatever its case), added
// as suggested beside the owner's own; studying by a tag draws from every bank, each question once.
const { app, seeded, recheckNow, instance } = useAiSuite();
const CLASSIFY = { aiProviderId: instance, enhance: { ...NO_ENHANCEMENTS, classify: true } };

type Browser = Awaited<ReturnType<typeof ownerWithBank>>['owner'];

/** One "cardiology" tag whatever the classifier's case, and each question's tags by name. */
async function expectTags(
  owner: Browser,
  { mine, highYield }: { mine: string; highYield: string },
  [first, heart]: (string | undefined)[],
) {
  const tags = (await owner.get('/api/tags')).json().tags as { id: string; name: string }[];
  expect(tags.filter((tag) => tag.name.toLowerCase() === 'cardiology')).toHaveLength(1);
  const immunology = tags.find((tag) => tag.name === 'Immunology');
  expect(immunology).toBeDefined();
  const tagsOf = async (id: string | undefined) =>
    ((await owner.get(`/api/questions/${id}`)).json().tags as { id: string; origin: string }[])
      .map(
        (tag) =>
          `${tag.id === mine ? 'cardiology' : tag.id === highYield ? 'high-yield' : 'immunology'}:${tag.origin}`,
      )
      .sort();
  expect(await tagsOf(first)).toEqual([
    'cardiology:suggested',
    'high-yield:manual',
    'immunology:suggested',
  ]);
  expect(await tagsOf(heart)).toEqual(['cardiology:suggested']);
}

describe('labels from the classifier (M41)', () => {
  it('gives a question two topics, shares one tag across banks, and studies each question once', async () => {
    const { owner, bankId } = await ownerWithBank(app());
    const second = (await owner.post('/api/banks', { name: 'Cardiology' })).json().id as string;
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

    await expectTags(owner, { mine, highYield }, [first, heart.ids[0]]);

    const start = (size: number) =>
      owner.post('/api/study/sessions', {
        scope: { bankIds: [bankId, second], tagIds: [mine] },
        kind: 'random',
        size,
        mode: 'tutor',
      });
    expect((await start(3)).json().error).toMatchObject({ fields: { available: '2' } });
    const session = (await start(2)).json();
    const stems = await Promise.all(
      [0, 1].map(async (at) => (await itemAt(owner, session.id, at)).json().stem as string),
    );
    expect(new Set(stems).size).toBe(2);
  });

  it('adds no tag when classifying is off', async () => {
    const { owner, bankId } = await ownerWithBank(app());
    const { ids, sourceId } = await seeded(owner, bankId, [{ stem: 'A cardiac question?' }]);
    await recheckNow(owner, sourceId, { ...CLASSIFY, enhance: NO_ENHANCEMENTS });
    expect((await owner.get(`/api/questions/${ids[0]}`)).json().tags).toEqual([]);
    expect((await owner.get('/api/tags')).json().tags).toEqual([]);
  });
});
