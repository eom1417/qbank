import { describe, expect, it } from 'vitest';
import { NO_ENHANCEMENTS } from '../../src/contracts/sources.js';
import { HOST_PROMPT_LIMIT } from '../../src/server/capabilities/providers/adapters/kit-ai.js';
import { ownerWithBank } from '../support/client.js';
import { lettered as options, useAiSuite } from '../support/ai-suite.js';

// M41 P0: one standard for every re-check. A question whose options hold the explanation is held,
// never verified; a real open question stays open; a second run asks nothing it was answered
// before; a batch too long for the host is split before it is sent, never cut or sent again.
const { app, rowOf, seeded, recheckNow, fakeHost, instance } = useAiSuite();
const VERIFY = { aiProviderId: instance, enhance: { ...NO_ENHANCEMENTS, verifyAnswers: true } };

describe('a re-check holds what it cannot trust (M41)', () => {
  it('holds options with the explanation glued in, unverified, and keeps a real essay open', async () => {
    const { owner, bankId } = await ownerWithBank(app());
    const glued = {
      stem: 'Which organ filters the blood?',
      options: options(
        'Liver',
        'Kidney. The correct answer is B because the nephron filters plasma.',
      ),
      answers: ['B'],
      reasons: ['single_signal'],
      status: 'needs_review' as const,
    };
    const essay = {
      stem: 'Describe the management of diabetic ketoacidosis.',
      options: [],
      answers: [],
      kind: 'essay' as const,
      provenance: 'missing' as const,
      reasons: ['essay'],
      status: 'needs_review' as const,
    };
    const { ids, sourceId } = await seeded(owner, bankId, [glued, essay]);
    const { job } = await recheckNow(owner, sourceId, VERIFY);
    expect(job.aiOutcome).toBe('done');
    const [held, open] = await Promise.all(ids.map(rowOf));
    expect(held).toMatchObject({ status: 'needs_review', answer_provenance: 'source' });
    expect(held?.review_reasons).toEqual(
      expect.arrayContaining(['malformed_options', 'single_signal']),
    );
    expect(open).toMatchObject({ kind: 'essay', options: [] });
    expect(open?.review_reasons).not.toContain('too_few_options');
  });
});

describe('a re-check run again (M41)', () => {
  it('asks the AI nothing it was answered before', async () => {
    const { owner, bankId } = await ownerWithBank(app());
    const seeds = [
      { stem: 'Confirmed?', options: options('The right answer', 'No'), answers: ['A'] },
      { stem: 'Also confirmed?', options: options('Yes', 'The longer answer'), answers: ['B'] },
    ];
    const { sourceId } = await seeded(owner, bankId, seeds);
    const before = fakeHost().asks.length;
    await recheckNow(owner, sourceId, VERIFY);
    const first = fakeHost().asks.length - before;
    expect(first).toBeGreaterThan(0);
    const { job } = await recheckNow(owner, sourceId, VERIFY);
    expect(job.aiOutcome).toBe('done');
    expect(fakeHost().asks.length - before - first).toBe(0);
  });
});

describe('a batch too long for the host (M41)', () => {
  it('is split before sending: every question verified, no prompt over the limit', async () => {
    const { owner, bankId } = await ownerWithBank(app());
    const long = (n: number) =>
      `Case ${n}: ${'a long history of the patient '.repeat(220)}what next?`;
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({
      stem: long(n),
      options: options('The right answer', 'No'),
      answers: ['A'],
    }));
    const { ids, sourceId } = await seeded(owner, bankId, seeds);
    const before = fakeHost().asks.length;
    const { job } = await recheckNow(owner, sourceId, VERIFY);
    const prompts = fakeHost()
      .asks.slice(before)
      .map((ask) => ask.body.prompt ?? '');
    expect(prompts.every((prompt) => prompt.length < HOST_PROMPT_LIMIT)).toBe(true);
    expect(job).toMatchObject({ aiOutcome: 'done', aiDetail: null });
    const rows = await Promise.all(ids.map(rowOf));
    expect(rows.map((row) => row.status)).toEqual(seeds.map(() => 'eligible'));
  });
});
