import type { createClient } from './client.js';
import { lettered as options, useAiSuite } from './ai-suite.js';
import type { SeedQuestion } from './questions.js';

type Browser = ReturnType<typeof createClient>;
type Suite = ReturnType<typeof useAiSuite>;

/** An MCQ keyed B, so the default answer in tests is right. */
export const mcq = (stem: string, right = 'Right answer'): SeedQuestion => ({
  stem,
  options: options('Wrong answer', right, 'Another wrong'),
  answers: ['B'],
});

/**
 * One bank holding several books of several years (M42): each seeded as its own source, named
 * and dated as an upload would be. Returns each book's source id and question ids.
 */
export async function seedBooks(
  suite: Suite,
  owner: Browser,
  bankId: string,
  books: Record<string, { year: number | null; questions: SeedQuestion[] }>,
) {
  const placed: Record<string, { sourceId: string; ids: string[] }> = {};
  for (const [name, book] of Object.entries(books)) {
    const { ids, sourceId } = await suite.seeded(owner, bankId, book.questions);
    await suite.app
      .db()
      .updateTable('source')
      .set({ file_name: `${name}.pdf`, edition_year: book.year })
      .where('id', '=', sourceId)
      .execute();
    placed[name] = { sourceId, ids };
  }
  return placed;
}

/** Puts these of the owner's tags on a question, by hand. */
export async function tagQuestion(owner: Browser, id: string, tagIds: string[]) {
  const version = (await owner.get(`/api/questions/${id}`)).json().version;
  await owner.patch(`/api/questions/${id}`, { expectedVersion: version, tagIds });
}

/** The owner's new tags by name. */
export async function makeTags(owner: Browser, names: string[]) {
  const ids: Record<string, string> = {};
  for (const name of names) ids[name] = (await owner.post('/api/tags', { name })).json().id;
  return ids;
}
