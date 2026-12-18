import type { RecheckRequest } from '../../../../contracts/sources.js';
import { AppError } from '../../../platform/errors/index.js';
import type { Actor } from '../../identity/index.js';
import type { SourcesDeps } from './deps.js';
import { idleSource, queueOn } from './source-job.js';

/** Every model the re-check would use must be one the instance offers now. */
async function checkModels(deps: SourcesDeps, actor: Actor, input: RecheckRequest) {
  const models = [input.aiModel, ...Object.values(input.models)];
  for (const model of [undefined, ...models.filter(Boolean)]) {
    const target = { instanceId: input.aiProviderId, ...(model ? { model } : {}) };
    if (!(await deps.ai.estimateFor(actor.accountId, target)))
      throw new AppError('validation_failed', { aiProviderId: 'invalid_value' });
  }
}

/**
 * Queues a re-check of a source (DEC-33, DEC-34): its saved questions are organized again and
 * improved as the owner chose, by the owner's AI. One job runs per source at a time; the report
 * is the import report. Returns the new job's id.
 */
export async function startRecheck(
  deps: SourcesDeps,
  actor: Actor,
  sourceId: string,
  input: RecheckRequest,
): Promise<string> {
  const source = await idleSource(deps, actor, sourceId, (s) => !s.answers_for_source_id);
  await checkModels(deps, actor, input);
  return queueOn(deps, source, {
    pages_total: 0,
    ai_provider_id: input.aiProviderId,
    ai_model: input.aiModel ?? null,
    ai_mode: 'recheck',
    ai_enhance: JSON.stringify(input.enhance),
    ai_roles: JSON.stringify(input.models),
  });
}
