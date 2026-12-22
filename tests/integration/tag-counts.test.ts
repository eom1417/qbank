// S-09 (M51): the classification manager shows each classification's number of questions and
// how many questions have none. Only the owner's own questions and classifications count;
// deleting a classification never deletes a question, it only adds them to the unclassified.
import { describe, expect, it } from 'vitest';
import { useAiSuite } from '../support/ai-suite.js';
import { ownerWithBank, registeredBrowser } from '../support/client.js';
import { makeTags, mcq, tagQuestion } from '../support/study-library.js';

const suite = useAiSuite();
const { app, seeded } = suite;

type Counts = { tags: { id: string; questions: number }[]; unclassified: number };
type Browser = Awaited<ReturnType<typeof ownerWithBank>>['owner'];
const counts = async (owner: Browser) => (await owner.get('/api/tags/counts')).json() as Counts;
const countOf = (all: Counts, id: string | undefined) =>
  all.tags.find((tag) => tag.id === id)?.questions ?? 0;

describe('classification counts (S-09)', () => {
  it("counts each classification's questions and the unclassified ones, the owner's only", async () => {
    const { owner, bankId } = await ownerWithBank(app());
    const { ids } = await seeded(owner, bankId, [mcq('One?'), mcq('Two?'), mcq('Three?')]);
    const tag = await makeTags(owner, ['Heart', 'Lungs']);
    await tagQuestion(owner, ids[0] ?? '', [tag['Heart'] ?? '', tag['Lungs'] ?? '']);
    await tagQuestion(owner, ids[1] ?? '', [tag['Heart'] ?? '']);
    const before = await counts(owner);
    expect(countOf(before, tag['Heart'])).toBe(2);
    expect(countOf(before, tag['Lungs'])).toBe(1);
    expect(before.unclassified).toBe(1);

    const other = await ownerWithBank(app());
    await seeded(other.owner, other.bankId, [mcq('Theirs?')]);
    const theirs = await counts(other.owner);
    expect(theirs.tags).toEqual([]);
    expect(theirs.unclassified).toBe(1);

    expect((await owner.delete(`/api/tags/${tag['Heart']}`)).statusCode).toBe(204);
    const after = await counts(owner);
    expect(countOf(after, tag['Heart'])).toBe(0);
    expect(after.unclassified).toBe(2);
    for (const id of ids) expect((await owner.get(`/api/questions/${id}`)).statusCode).toBe(200);
  });

  it('asks for a signed-in account', async () => {
    const { browser } = await registeredBrowser(app());
    expect((await browser.get('/api/tags/counts')).statusCode).toBe(200);
    const anonymous = await app().inject({ method: 'GET', url: '/api/tags/counts' });
    expect(anonymous.statusCode).toBe(401);
  });
});
