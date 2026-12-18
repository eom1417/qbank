import type { AiFailure } from '../../providers/index.js';
import type { EnhanceStepId, OnStep } from '../detection/contract.js';

// M41: the contract of every improvement the owner may choose. Each run says, per improvement,
// how many questions it applied to, how many the AI answered, how many it left (too large, an
// unreadable reply) and why it stopped; an improvement switched off says so and asks nothing.

export interface Tally {
  /** Questions (or pairs) the improvement applies to. */
  applicable: number;
  /** Those the AI answered and whose result was used. */
  answered: number;
  /** Those it could not take; they stay as they were. */
  left: number;
  /** Those not asked because the AI is not shown all they need (a picture, a case; A1). */
  unseen?: number;
  /** Why it stopped; what was answered before stays. */
  failure: AiFailure | null;
}

export const emptyTally = (applicable = 0): Tally => ({
  applicable,
  answered: 0,
  left: 0,
  failure: null,
});

/** Two tallies of the same improvement, summed (its parts, or its batches). */
export const addTally = (a: Tally, b: Tally): Tally => ({
  applicable: a.applicable + b.applicable,
  answered: a.answered + b.answered,
  left: a.left + b.left,
  failure: a.failure ?? b.failure,
});

/** The card's note: what was left and why it stopped, beside the counts. */
function noteOf(tally: Tally): string | null {
  const parts = [
    ...(tally.left > 0 ? [`${tally.left} left`] : []),
    ...(tally.unseen ? [`${tally.unseen} not shown in full`] : []),
    ...(tally.failure ? [tally.failure] : []),
  ];
  return parts.length > 0 ? parts.join(' · ') : null;
}

/** Reports one improvement's result: done (some answered), failed, or skipped with its reason. */
export async function reportStep(
  onStep: OnStep | undefined,
  step: EnhanceStepId,
  tally: Tally | 'off',
) {
  if (!onStep) return;
  if (tally === 'off') {
    await onStep({ step, status: 'skipped', done: 0, total: 0, note: 'off' });
    return;
  }
  if (tally.applicable === 0) {
    await onStep({
      step,
      status: 'skipped',
      done: 0,
      total: 0,
      note: noteOf(tally) ?? 'none applicable',
    });
    return;
  }
  // Nothing answered of what applied is no success, whatever the reason: never a silent pass.
  const status = tally.failure || tally.answered === 0 ? 'failed' : 'done';
  await onStep({
    step,
    status,
    done: tally.answered,
    total: tally.applicable,
    note: noteOf(tally),
  });
}
