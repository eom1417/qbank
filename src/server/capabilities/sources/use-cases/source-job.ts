import { AppError, notFound } from '../../../platform/errors/index.js';
import { isId } from '../../../platform/ids.js';
import type { Actor } from '../../identity/index.js';
import type { SourceRow } from '../adapters/import-repository.js';
import type { SourcesDeps } from './deps.js';

// A new job on a source already imported (re-check, read again): the owner's source no job reads
// now, and the job queued on it. One job runs per source at a time.

type NewJob = Parameters<SourcesDeps['imports']['addJob']>[0];
type JobFields = Omit<
  NewJob,
  'id' | 'owner_id' | 'source_id' | 'stage' | 'created_at' | 'updated_at'
>;

/** The owner's source for the job; a missing, foreign or unsuitable one is not found. */
export async function idleSource(
  deps: SourcesDeps,
  actor: Actor,
  sourceId: string,
  suits: (source: SourceRow) => boolean,
): Promise<SourceRow> {
  const source = isId(sourceId) ? await deps.imports.findSource(actor.accountId, sourceId) : null;
  if (!source || !suits(source)) throw notFound();
  if (await deps.imports.runningJobOf(source.id)) throw new AppError('not_retryable');
  return source;
}

/** Queues the job on the source, stamped now; returns its id. */
export async function queueOn(deps: SourcesDeps, source: SourceRow, fields: JobFields) {
  const id = deps.newId();
  const now = deps.clock.now();
  await deps.imports.addJob({
    ...fields,
    id,
    owner_id: source.owner_id,
    source_id: source.id,
    stage: 'queued',
    created_at: now,
    updated_at: now,
  });
  return id;
}
