import type { JobRow } from '../adapters/import-repository.js';

/** The AI an import job runs on: its instance and, if chosen, that instance's model. */
export const aiTargetOf = (job: Pick<JobRow, 'ai_provider_id' | 'ai_model'>) => ({
  instanceId: job.ai_provider_id ?? '',
  ...(job.ai_model ? { model: job.ai_model } : {}),
});
