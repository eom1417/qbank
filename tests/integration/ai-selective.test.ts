import { describe, expect, it } from 'vitest';
import { NO_ENHANCEMENTS } from '../../src/contracts/ai-capabilities.js';
import { lettered as options, useAiSuite } from '../support/ai-suite.js';

// B (selective reprocessing): checking a source again runs only what was chosen this time. Adding
// explanations asks for explanations alone; another verification model asks the solvers alone,
// and neither reads the file again.
const { bankOf, recheckNow, fakeHost, instance } = useAiSuite();

const promptsSince = (from: number) =>
  fakeHost()
    .asks.slice(from)
    .map((ask) => (ask.body.prompt ?? '').split('\n')[0] ?? '');

describe('a source checked again for one more thing', () => {
  it('asks only for explanations, then only the solvers, and reads no page', async () => {
    const { owner, sourceId } = await bankOf([
      { stem: 'Which drug?', options: options('The right answer', 'No'), answers: ['A'] },
    ]);
    const before = fakeHost().asks.length;
    const explain = { ...NO_ENHANCEMENTS, explainOptions: true };
    const first = await recheckNow(owner, sourceId, { aiProviderId: instance, enhance: explain });
    expect(first.job.stage).not.toBe('failed');
    const explained = promptsSince(before);
    expect(explained.length).toBeGreaterThan(0);
    expect(explained.every((prompt) => prompt.startsWith('You write a study note'))).toBe(true);
    const between = fakeHost().asks.length;
    const verify = { ...NO_ENHANCEMENTS, verifyAnswers: true };
    await recheckNow(owner, sourceId, { aiProviderId: instance, enhance: verify });
    const verified = promptsSince(between);
    expect(verified.length).toBeGreaterThan(0);
    expect(verified.every((prompt) => prompt.includes('examiner'))).toBe(true);
    // A re-check reads no file: its capture step says so.
    const steps = first.job.steps as { step: string; note: string | null }[];
    expect(steps.find((step) => step.step === 'assist')?.note).toBe('no file read');
  });
});
