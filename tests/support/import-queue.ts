import { randomUUID } from 'node:crypto';
import { ownerWithBank } from './client.js';
import type { useTestApp } from './test-app.js';

type SuiteApp = ReturnType<typeof useTestApp>;

/** An account with a bank, as the queue sees it: its id, e-mail and a way to queue files. */
async function queueAccount(app: SuiteApp) {
  const { owner, bankId } = await ownerWithBank(app());
  const bank = await app
    .db()
    .selectFrom('bank')
    .select('owner_id')
    .where('id', '=', bankId)
    .executeTakeFirstOrThrow();
  const { email } = await app
    .db()
    .selectFrom('account')
    .select('email')
    .where('id', '=', bank.owner_id)
    .executeTakeFirstOrThrow();
  return { owner, bankId, ownerId: bank.owner_id, email };
}

export type QueueAccount = Awaited<ReturnType<typeof queueAccount>>;

/** Queues one file for the account at `at` and returns its job id. */
async function queueFile(app: SuiteApp, who: QueueAccount, at: Date, pages: number) {
  const db = app.db();
  const sourceId = randomUUID();
  const jobId = randomUUID();
  await db
    .insertInto('source')
    .values({
      ...{ id: sourceId, owner_id: who.ownerId, bank_id: who.bankId },
      ...{ file_name: `f${at.getTime()}.pdf`, byte_size: 1, sha256: randomUUID(), blob_key: null },
      ...{ page_count: pages, page_from: 1, page_to: pages, language: 'en' },
      ...{ source_type: 'questions', created_at: at },
    })
    .execute();
  await db
    .insertInto('import_job')
    .values({
      ...{ id: jobId, owner_id: who.ownerId, source_id: sourceId, stage: 'queued' },
      ...{ pages_total: pages, ai_provider_id: null, created_at: at, updated_at: at },
    })
    .execute();
  return jobId;
}

/**
 * Queued import jobs written straight to the table, for the queue's own tests (M31, A2): an
 * account with a bank, and files queued one moment apart.
 */
export function queueFixtures(app: SuiteApp) {
  let tick = 0;
  return {
    account: () => queueAccount(app),
    queue: (who: QueueAccount, pages = 10) =>
      queueFile(app, who, new Date(Date.UTC(2026, 0, 1, 0, 0, tick++)), pages),
  };
}
