import { describe, expect, it } from 'vitest';
import {
  contextBatches,
  partsOf,
  questionBlock,
  type TriageQuestion,
} from '../../../../src/server/capabilities/sources/domain/triage/batch.js';

// A2: a question goes to the solvers with its case and picture, never its key.
const question = (id: string, extra: Partial<TriageQuestion> = {}): TriageQuestion => ({
  id,
  stem: `Stem ${id}?`,
  options: [
    { letter: 'A', text: 'One' },
    { letter: 'B', text: 'Two' },
  ],
  ...extra,
});

describe('a question with its context', () => {
  it('reads its case first and says its picture follows', () => {
    const block = questionBlock(question('q1', { case: 'A man, 54.', pictures: ['png'] }));
    expect(block.split('\n')).toEqual([
      '[q1] Case: A man, 54.',
      '[q1] Stem q1?',
      '(1 picture(s) of this question follow the text.)',
      'A. One',
      'B. Two',
    ]);
    expect(questionBlock(question('q2'))).toBe('[q2] Stem q2?\nA. One\nB. Two');
  });

  it('goes alone in its request when it has a picture, which follows the text', () => {
    const items = [question('q1'), question('q2', { pictures: ['png'] }), question('q3')];
    const batches = contextBatches(items);
    expect(batches.map((batch) => batch.map((item) => item.id))).toEqual([['q1', 'q3'], ['q2']]);
    expect(partsOf('text', batches[1] ?? [])).toEqual([
      { type: 'text', text: 'text' },
      { type: 'image', mediaType: 'image/png', base64: 'png' },
    ]);
    expect(partsOf('text', batches[0] ?? [])).toEqual([{ type: 'text', text: 'text' }]);
  });
});
