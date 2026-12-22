import type { ImportResponse } from '../../../contracts/sources.js';
import { FINISHED_STAGES } from './api.js';

// M51 (§21–22): how far one import is, said only where it can be measured: pages while the file
// is read, else the running step's own count; anything else is shown as work under way.

export interface ImportShare {
  /** 0 to 100, or null when nothing measurable is running (an indeterminate bar). */
  percent: number | null;
  done: number;
  total: number;
  /** What the count is of: the pages read, or the step running. */
  of: 'pages' | ImportResponse['steps'][number]['step'] | null;
}

/** Never 100 while something still runs: only the end of the import is whole (DF-28). */
const share = (done: number, total: number) => Math.min(99, Math.floor((done / total) * 100));

export function importShare(job: ImportResponse): ImportShare {
  if (FINISHED_STAGES.has(job.stage)) return { percent: 100, done: 0, total: 0, of: null };
  if (job.stage === 'reading' && job.pagesTotal > 0 && job.pagesDone < job.pagesTotal)
    return {
      percent: share(job.pagesDone, job.pagesTotal),
      done: job.pagesDone,
      total: job.pagesTotal,
      of: 'pages',
    };
  const running = job.steps.find((step) => step.status === 'running' && step.total > 0);
  if (running)
    return {
      percent: share(running.done, running.total),
      done: running.done,
      total: running.total,
      of: running.step,
    };
  return { percent: null, done: 0, total: 0, of: null };
}

const POLL_MS = 2000;
const MAX_WAIT_MS = 30_000;

/** The wait before the next look at the job: longer after each failed one, never past 30 s. */
export const pollDelay = (failures: number) =>
  Math.min(MAX_WAIT_MS, POLL_MS * 2 ** Math.max(0, failures));
