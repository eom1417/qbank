import type { OnStep, StepId, StepReport } from '../detection/contract.js';
import type { SourcesDeps } from './deps.js';

/** The steps in the order the card lists them: detection (M39 §5), then the AI work (M41). */
const STEP_ORDER: readonly StepId[] = [
  'map',
  'inspect',
  'read',
  'roles',
  'link',
  'check',
  'assist',
  'save',
  'improve',
  'verify',
  'topic_review',
  'explain_options',
  'update_notes',
  'classify',
  'duplicates',
];

/** Keeps one report per step in step order, whatever order the steps report in. */
function upsertStep(steps: readonly StepReport[], report: StepReport): StepReport[] {
  const rest = steps.filter((step) => step.step !== report.step);
  return [...rest, report].sort((a, b) => STEP_ORDER.indexOf(a.step) - STEP_ORDER.indexOf(b.step));
}

/**
 * Saves each step's report on the job, so the import card follows detection live. A run that
 * goes on from an earlier one (a retry) starts from the steps the job already has.
 */
export function stepRecorder(
  deps: SourcesDeps,
  jobId: string,
  earlier: readonly StepReport[] = [],
): OnStep {
  let steps: StepReport[] = [...earlier];
  return async (report) => {
    steps = upsertStep(steps, report);
    await deps.imports.update(jobId, { steps: JSON.stringify(steps) });
  };
}
