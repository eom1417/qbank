import { describe, expect, it } from 'vitest';
import { lettered as options, useAiSuite, SETTLE_ANSWERS } from '../support/ai-suite.js';

// A1 (DEC-33): where an answer came from, whether it was checked, and whether the user took it
// are three facts. No re-check turns one into another. The fake models pick the longest option.
const { rowOf, bankOf, recheckNow, fakeHost } = useAiSuite();

describe("an AI's answer re-checked again and again", () => {
  it('never becomes the file’s, however often models agree with it', async () => {
    const seeds = [
      { stem: 'No key?', options: options('No', 'The answer here'), answers: [] },
      { stem: 'A mark an AI read?', options: options('No', 'The answer here'), answers: ['B'] },
    ].map((seed) => ({
      ...seed,
      provenance: seed.answers.length > 0 ? ('ai_suggested' as const) : ('missing' as const),
      status: 'needs_review' as const,
      reasons: [seed.answers.length > 0 ? 'ai_suggested' : 'no_answer'],
    }));
    const { owner, bankId, ids, sourceId } = await bankOf(seeds);
    for (const round of [1, 2, 3]) {
      await recheckNow(owner, sourceId, SETTLE_ANSWERS);
      for (const row of await Promise.all(ids.map(rowOf)))
        expect([round, row.answer_letter, row.answer_provenance, row.status]).toEqual([
          round,
          'B',
          'ai_suggested',
          'needs_review',
        ]);
    }
    const pool = (await owner.get(`/api/banks/${bankId}/sources`)).json().sources;
    expect(pool[0].questions.eligible).toBe(0);
  });

  it('keeps the file’s answer beside a correction, also when checked again', async () => {
    const wrong = { stem: 'Wrong key?', options: options('The real answer', 'Key') };
    const { owner, ids, sourceId } = await bankOf([{ ...wrong, answers: ['B'] }]);
    for (let round = 0; round < 2; round += 1) {
      await recheckNow(owner, sourceId, SETTLE_ANSWERS);
      const row = await rowOf(ids[0] ?? '');
      expect(row).toMatchObject({
        answer_letter: 'A',
        file_answer: 'B',
        answer_provenance: 'ai_suggested',
        status: 'needs_review',
      });
      expect(row.review_reasons).toEqual(expect.arrayContaining(['ai_suggested', 'ai_disagrees']));
    }
  });
});

describe('a question the solvers are not shown in full', () => {
  it('is not checked, so its missing picture and doubts still hold it', async () => {
    const held = { status: 'needs_review' as const, options: options('The right answer', 'No') };
    const { owner, ids, sourceId } = await bankOf([
      { ...held, stem: 'No picture?', answers: ['A'], reasons: ['media_not_kept'] },
      { ...held, stem: 'Doubtful text?', answers: ['A'], reasons: ['detection_doubt'] },
    ]);
    const asked = fakeHost().asks.length;
    await recheckNow(owner, sourceId, SETTLE_ANSWERS);
    expect(fakeHost().asks.length).toBe(asked);
    const rows = await Promise.all(ids.map(rowOf));
    expect(rows.map((row) => [row.review_reasons, row.status])).toEqual([
      [['media_not_kept'], 'needs_review'],
      [['detection_doubt'], 'needs_review'],
    ]);
  });
});
