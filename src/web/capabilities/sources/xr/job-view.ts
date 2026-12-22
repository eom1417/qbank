import type { ImportResponse, StepReport } from '../../../../contracts/sources.js';
import type { StepState } from '../../../design-system/components/xr/core/Steps.js';
import { FINISHED_STAGES } from '../api.js';

// S-15/S-16: where an import stands, said only from the job the server keeps (BE-22).

export type JobStatus =
  'running' | 'waiting' | 'paused' | 'partial' | 'failed' | 'done' | 'cancelled';

const ENDED: Partial<Record<ImportResponse['stage'], JobStatus>> = {
  completed: 'done',
  needs_review: 'partial',
  partial_failure: 'partial',
  failed: 'failed',
  cancelled: 'cancelled',
};

/** The job's status in the queue's words; a paused import waits for its subscription (Q16). */
export function jobStatus(job: ImportResponse): JobStatus {
  const ended = ENDED[job.stage];
  if (ended) return ended;
  if (job.ai?.resumesAt) return 'paused';
  return job.stage === 'queued' && job.queuePosition !== null ? 'waiting' : 'running';
}

export const isFinished = (job: ImportResponse) => FINISHED_STAGES.has(job.stage);

/** Found, ready and held: the saved questions once it ended (M50), the live counts before. */
export function jobCounts(job: ImportResponse) {
  const found = job.outcome?.questions ?? job.questionsFound;
  const held = job.outcome?.held ?? job.questionsReview;
  return { found, held, ready: job.outcome?.ready ?? Math.max(0, found - held) };
}

/** The server cancels only a waiting import, or one paused for its subscription. */
export function canCancel(job: ImportResponse) {
  const status = jobStatus(job);
  return status === 'waiting' || status === 'paused';
}

/** The server runs again an import that failed or failed in part (FR-23-005). */
export const canRetry = (job: ImportResponse) =>
  job.stage === 'failed' || job.stage === 'partial_failure';

const STEP_STATE: Record<StepReport['status'], StepState> = {
  pending: 'todo',
  running: 'now',
  done: 'done',
  skipped: 'off',
  failed: 'failed',
};

/** The stages a waiting import will run, before the server reported any. */
const AHEAD: readonly StepReport['step'][] = ['map', 'read', 'roles', 'link', 'check', 'save'];

export interface JobStep {
  id: StepReport['step'];
  state: StepState;
  done: number;
  total: number;
}

/** The steps the server reported, in its order; an ended job that reported none shows none. */
export function jobSteps(job: ImportResponse): JobStep[] {
  if (job.steps.length > 0)
    return job.steps.map((s) => ({
      id: s.step,
      state: STEP_STATE[s.status],
      done: s.done,
      total: s.total,
    }));
  if (isFinished(job)) return [];
  return AHEAD.map((id) => ({ id, state: 'todo', done: 0, total: 0 }));
}
