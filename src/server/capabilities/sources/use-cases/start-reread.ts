import { AppError, notFound } from '../../../platform/errors/index.js';
import { isId } from '../../../platform/ids.js';
import type { Actor } from '../../identity/index.js';
import type { SourceRow } from '../adapters/import-repository.js';
import type { SourcesDeps } from './deps.js';
import { storeReadablePdf, type Upload } from './start-import.js';

// M50: "Read the book again" reads a book's original PDF again, page by page, with the free
// reading: no AI, no rewriting. It is not "Check again with AI", which reads no file. When the
// original is no longer kept, the same PDF must be chosen again: the one whose fingerprint the
// book was imported with, so no other file can ever replace a book's questions.

/** The original back in storage from the same file, or refused with a clear reason. */
async function restoreFrom(deps: SourcesDeps, actor: Actor, source: SourceRow, upload: Upload) {
  const stored = await storeReadablePdf(deps, upload);
  const same = stored.blob.sha256 === source.sha256;
  if (!same || !(await deps.imports.restoreOriginal(actor.accountId, source.id, stored.blob.key))) {
    await stored.discard();
    throw new AppError(same ? 'not_retryable' : 'different_file');
  }
}

/** The original kept or chosen again; an upload sent beside a kept original is not stored. */
async function originalOf(
  deps: SourcesDeps,
  actor: Actor,
  source: SourceRow,
  upload: Upload | null,
) {
  if (source.blob_key) {
    upload?.data.resume();
    return;
  }
  if (!upload) throw new AppError('original_deleted');
  await restoreFrom(deps, actor, source, upload);
}

/** Queues the book's free reading again on the same source; returns the new import's id. */
export async function startReread(
  deps: SourcesDeps,
  actor: Actor,
  sourceId: string,
  upload: Upload | null,
): Promise<string> {
  const source = isId(sourceId) ? await deps.imports.findSource(actor.accountId, sourceId) : null;
  if (!source || source.source_type === 'answer_key') throw notFound();
  if (await deps.imports.runningJobOf(source.id)) throw new AppError('not_retryable');
  await originalOf(deps, actor, source, upload);
  const id = deps.newId();
  const now = deps.clock.now();
  await deps.imports.addJob({
    id,
    owner_id: actor.accountId,
    source_id: source.id,
    stage: 'queued',
    pages_total: source.page_to - source.page_from + 1,
    ai_provider_id: null,
    ai_model: null,
    ai_mode: 'pipeline',
    reread: true,
    created_at: now,
    updated_at: now,
  });
  return id;
}
