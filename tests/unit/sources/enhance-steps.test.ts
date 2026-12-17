import { describe, expect, it } from 'vitest';
import type { StepReport } from '../../../src/contracts/sources.js';
import { reportStep } from '../../../src/server/capabilities/sources/use-cases/enhance-steps.js';

async function reported(tally: Parameters<typeof reportStep>[2]) {
  const seen: StepReport[] = [];
  await reportStep(async (step) => void seen.push(step as StepReport), 'classify', tally);
  return seen[0];
}

describe('each improvement says what it did (M41)', () => {
  it('says off, or none applicable, and asks nothing', async () => {
    expect(await reported('off')).toMatchObject({ status: 'skipped', note: 'off' });
    expect(await reported({ applicable: 0, answered: 0, left: 0, failure: null })).toMatchObject({
      status: 'skipped',
      note: 'none applicable',
    });
  });

  it('counts what was done and what was left, and why it stopped', async () => {
    expect(await reported({ applicable: 10, answered: 8, left: 2, failure: null })).toEqual({
      step: 'classify',
      status: 'done',
      done: 8,
      total: 10,
      note: '2 left',
    });
    expect(
      await reported({ applicable: 10, answered: 4, left: 0, failure: 'too_large' }),
    ).toMatchObject({
      status: 'failed',
      note: 'too_large',
    });
  });

  it('never calls a step done when the AI answered none of it', async () => {
    expect(await reported({ applicable: 5, answered: 0, left: 5, failure: null })).toMatchObject({
      status: 'failed',
      done: 0,
      note: '5 left',
    });
  });
});
