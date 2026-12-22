/** How an ended import turned out, as it is announced (FR-22-003). */
export type ImportOutcome = 'review' | 'partial' | 'failed' | 'done';

/** Never success when it was partial or failed, and held questions are said first. */
export function importOutcome(stage: string): ImportOutcome {
  if (stage === 'needs_review') return 'review';
  if (stage === 'partial_failure') return 'partial';
  return stage === 'failed' ? 'failed' : 'done';
}
