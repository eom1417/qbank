import {
  Enhancements,
  NO_ENHANCEMENTS,
  importPermits,
  type AiCapability,
} from '../../../../contracts/ai-capabilities.js';
import type { AiPermits } from '../../providers/index.js';
import type { JobRow } from '../adapters/import-repository.js';

/**
 * What a job improves (DEC-34); an old job without the column improves nothing. Every job does
 * what its owner chose, whatever read its file (M41, DEC-45): the file's own text stays version
 * 1, a polished text or a new option is a later version with its badge, and is checked first.
 */
export function enhanceOf(job: Pick<JobRow, 'ai_enhance'>): Enhancements {
  const parsed = Enhancements.safeParse(job.ai_enhance);
  return parsed.success ? parsed.data : NO_ENHANCEMENTS;
}
/**
 * What an import job may send to its owner's AI (A2): only the features its owner chose for this
 * job, never one implied by another or by an older job's missing choice.
 */
export function jobPermits(
  job: Pick<JobRow, 'ai_provider_id' | 'ai_enhance' | 'ai_mode'>,
): AiPermits {
  // A legacy `verify`/`read` job still queued reads by the pipeline with no AI (DEC-54 §15).
  const legacy = job.ai_mode === 'verify' || job.ai_mode === 'read';
  const allows: ReadonlySet<AiCapability> =
    job.ai_provider_id && !legacy ? importPermits(enhanceOf(job)) : new Set();
  return { allows };
}

/** Whether the job may use any of these features. */
export const jobMay = (permits: AiPermits, ...capabilities: AiCapability[]) =>
  capabilities.some((capability) => permits.allows.has(capability));
