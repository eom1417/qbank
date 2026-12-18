import { describe, expect, it } from 'vitest';
import { NO_ENHANCEMENTS } from '../../src/contracts/ai-capabilities.js';
import { ownerWithBank } from '../support/client.js';
import { useAiSuite } from '../support/ai-suite.js';

// M51: the app names no field of study. A new library starts empty; whatever field the questions
// come from (law, engineering, medicine), the classifier's names become the library's, and a
// second import reuses them instead of making copies.
const { app, seeded, recheckNow, instance } = useAiSuite();
const CLASSIFY = { aiProviderId: instance, enhance: { ...NO_ENHANCEMENTS, classify: true } };

describe('classification in any field (M51)', () => {
  it('starts empty, takes unrelated fields, and reuses names on a second import', async () => {
    const { owner, bankId } = await ownerWithBank(app());
    expect((await owner.get('/api/tags')).json().tags).toEqual([]);
    const law = await seeded(owner, bankId, [
      { stem: 'Which element of negligence is missing here?' },
      { stem: 'A simply supported beam under bending: the maximum moment?' },
    ]);
    await recheckNow(owner, law.sourceId, CLASSIFY);
    const again = await seeded(owner, bankId, [{ stem: 'Is this tort negligence?' }]);
    await recheckNow(owner, again.sourceId, CLASSIFY);

    const tags = (await owner.get('/api/tags')).json().tags as {
      name: string;
      kind: string;
    }[];
    expect(tags.map((tag) => `${tag.name}:${tag.kind}`).sort()).toEqual([
      'Beams:category',
      'Civil Law:system',
      'Negligence:subtopic',
      'Structural Engineering:system',
      'Torts:category',
    ]);
    const later = (await owner.get(`/api/questions/${again.ids[0]}`)).json().tags as unknown[];
    expect(later).toHaveLength(3);
  });
});
