import { describe, expect, it } from 'vitest';
import { ownerWithBank } from '../support/client.js';
import { useAiSuite } from '../support/ai-suite.js';
import { makeTags, mcq, seedBooks, tagQuestion } from '../support/study-library.js';

// M42 review C: an exam, year or source tag is the book's metadata, not a medical label. A
// question holding only such tags is still medically unclassified, and they are not offered as
// systems or topics (the books and years filter covers them).
const suite = useAiSuite();

async function build() {
  const { owner, bankId } = await ownerWithBank(suite.app());
  const books = await seedBooks(suite, owner, bankId, {
    'PREP 2022': {
      year: 2022,
      questions: [
        mcq('First drug in stable angina?'),
        mcq('Most common cause of croup?'),
        mcq('Iron dose in deficiency?'),
        mcq('Best test for heart failure?'),
      ],
    },
  });
  const tags = await makeTags(owner, ['Cardiology', 'PREP 2022', 'Exam: PREP', 'Heart failure']);
  const [angina, croup, , failure] = books['PREP 2022']?.ids ?? [];
  await tagQuestion(owner, angina ?? '', [tags['Cardiology'] ?? '']);
  await tagQuestion(owner, croup ?? '', [tags['PREP 2022'] ?? '']);
  await tagQuestion(owner, failure ?? '', [tags['Exam: PREP'] ?? '', tags['Heart failure'] ?? '']);
  return { owner, bankId, tags };
}

describe('the medically unclassified (M42 review C)', () => {
  it('counts a question with only exam or year tags, and offers no metadata tag', async () => {
    const { owner, bankId, tags } = await build();
    const scope = { bankIds: [bankId] };
    const facets = (await owner.post('/api/study/facets', { scope })).json();
    expect(facets.untagged).toBe(2);
    const offered = facets.tags.map((t: { id: string }) => t.id).sort();
    expect(offered).toEqual([tags['Cardiology'], tags['Heart failure']].sort());
    const preview = await owner.post('/api/study/preview', {
      scope: { ...scope, untaggedOnly: true },
      kind: 'random',
    });
    expect(preview.json().available).toBe(2);
  });
});
