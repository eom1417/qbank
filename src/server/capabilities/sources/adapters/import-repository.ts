import type { Selectable } from 'kysely';
import { sql } from 'kysely';
import { isForeignKeyViolation } from '../../../platform/db/errors.js';
import type { Db } from '../../../platform/db/index.js';
import type { Database } from '../../../platform/db/schema.js';
import { claimNext, listQueue, queuePosition, renewLease } from './import-queue.js';

export type SourceRow = Selectable<Database['source']>;
export type JobRow = Selectable<Database['import_job']>;
export type PageRow = Selectable<Database['import_page']>;

type NewSource = Omit<SourceRow, 'byte_size'> & { byte_size: number };
type NewJob = Pick<
  JobRow,
  | 'id'
  | 'owner_id'
  | 'source_id'
  | 'stage'
  | 'pages_total'
  | 'ai_provider_id'
  | 'ai_model'
  | 'ai_mode'
  | 'created_at'
  | 'updated_at'
> & {
  ai_roles?: string | null;
  ai_enhance?: string | null;
  ai_tier?: string | null;
  reread?: boolean;
};
type JobChanges = Partial<
  Omit<
    JobRow,
    | 'id'
    | 'owner_id'
    | 'source_id'
    | 'created_at'
    | 'ai_roles'
    | 'ai_enhance'
    | 'ai_usage'
    | 'pipeline_facts'
    | 'steps'
  > & {
    ai_roles: string;
    ai_enhance: string;
    ai_usage: string;
    pipeline_facts: string;
    steps: string;
  }
>;
type NewPage = Omit<PageRow, 'content'> & { content: string };

/** Saves the source and its queued job together; `bank_missing` when the bank is not the owner's. */
async function create(db: Db, source: NewSource, job: NewJob): Promise<'created' | 'bank_missing'> {
  try {
    await db.transaction().execute(async (trx) => {
      await trx.insertInto('source').values(source).execute();
      await trx.insertInto('import_job').values(job).execute();
    });
    return 'created';
  } catch (error) {
    if (isForeignKeyViolation(error)) return 'bank_missing';
    throw error;
  }
}

const savePage = (db: Db, page: NewPage) =>
  db
    .insertInto('import_page')
    .values(page)
    .onConflict((conflict) =>
      conflict.columns(['job_id', 'page_no']).doUpdateSet({
        status: page.status,
        reading: page.reading,
        content: page.content,
        warning: page.warning,
      }),
    )
    .execute();

/** Pages with something to report: read by OCR, unreadable, or failed. */
const reportPages = (db: Db, jobId: string) =>
  db
    .selectFrom('import_page')
    .select(['page_no', 'status', 'reading', 'warning'])
    .where('job_id', '=', jobId)
    .where((eb) => eb.or([eb('status', '!=', 'done'), eb('warning', 'is not', null)]))
    .orderBy('page_no')
    .execute();

/** The bank's sources with their latest import, newest first (UI-23). */
const listSources = (db: Db, ownerId: string, bankId: string) =>
  db
    .selectFrom('source')
    .innerJoin('import_job', 'import_job.source_id', 'source.id')
    .selectAll('source')
    .select(['import_job.id as job_id', 'import_job.stage as job_stage'])
    .where('source.owner_id', '=', ownerId)
    .where('source.bank_id', '=', bankId)
    .orderBy('source.created_at', 'desc')
    .execute();

const countPages = async (db: Db, jobId: string) => {
  const row = await db
    .selectFrom('import_page')
    .select(sql<string>`count(*)`.as('n'))
    .where('job_id', '=', jobId)
    .executeTakeFirstOrThrow();
  return Number(row.n);
};

/** An import of the source that is still queued or being read. */
const runningJobOf = (db: Db, sourceId: string) =>
  db
    .selectFrom('import_job')
    .select('id')
    .where('source_id', '=', sourceId)
    .where('stage', 'in', ['queued', 'reading', 'extracting', 'verifying', 'matching'])
    .executeTakeFirst();

/** Keeps the source and its questions; only the stored original goes (FR-19-001). */
const forgetOriginal = (db: Db, ownerId: string, sourceId: string) =>
  db
    .updateTable('source')
    .set({ blob_key: null })
    .where('owner_id', '=', ownerId)
    .where('id', '=', sourceId)
    .execute();

/** The original stored again (M50): only where none is kept, so a kept one is never replaced. */
const restoreOriginal = async (db: Db, ownerId: string, sourceId: string, blobKey: string) => {
  const result = await db
    .updateTable('source')
    .set({ blob_key: blobKey, original_expires_at: null })
    .where('owner_id', '=', ownerId)
    .where('id', '=', sourceId)
    .where('blob_key', 'is', null)
    .executeTakeFirst();
  return Number(result.numUpdatedRows) === 1;
};

const setOriginalExpiry = (db: Db, sourceId: string, at: Date | null) =>
  db.updateTable('source').set({ original_expires_at: at }).where('id', '=', sourceId).execute();

/** Originals whose stated period is over (DEC-13), still stored. */
const expiredOriginals = (db: Db, now: Date) =>
  db
    .selectFrom('source')
    .select(['id', 'owner_id', 'blob_key'])
    .where('original_expires_at', '<=', now)
    .where('blob_key', 'is not', null)
    .limit(50)
    .execute();

/** One page of the owner's source as its latest import read it, for an AI fix (M7.4). */
const pageOfSource = (db: Db, ownerId: string, sourceId: string, page: number) =>
  db
    .selectFrom('import_page')
    .innerJoin('import_job', 'import_job.id', 'import_page.job_id')
    .select('import_page.content')
    .where('import_job.owner_id', '=', ownerId)
    .where('import_job.source_id', '=', sourceId)
    .where('import_page.page_no', '=', page)
    .where('import_page.status', '=', 'done')
    .orderBy('import_job.created_at', 'desc')
    .executeTakeFirst();

/** The owner's imports that ended since the given time, newest first (FR-22-003). */
const recentlyEnded = (db: Db, ownerId: string, since: Date) =>
  db
    .selectFrom('import_job')
    .innerJoin('source', 'source.id', 'import_job.source_id')
    .select([
      'import_job.id',
      'import_job.stage',
      'import_job.questions_found',
      'import_job.questions_review',
      'import_job.finished_at',
      'source.bank_id',
      'source.file_name',
    ])
    .where('import_job.owner_id', '=', ownerId)
    .where('import_job.finished_at', '>=', since)
    .where('source.sha256', 'not like', 'restored:%')
    .orderBy('import_job.finished_at', 'desc')
    .limit(20)
    .execute();

/** The owner's latest import jobs, newest first; restored books are not imports (BE-22). */
const latestJobIds = (db: Db, ownerId: string, limit: number) =>
  db
    .selectFrom('import_job')
    .innerJoin('source', 'source.id', 'import_job.source_id')
    .select('import_job.id')
    .where('import_job.owner_id', '=', ownerId)
    .where('source.sha256', 'not like', 'restored:%')
    .orderBy('import_job.created_at', 'desc')
    .orderBy('import_job.id', 'desc')
    .limit(limit)
    .execute();

/** Every source row of a bank, imported or restored (M13). */
const sourcesOfBank = (db: Db, ownerId: string, bankId: string) =>
  db
    .selectFrom('source')
    .selectAll()
    .where('owner_id', '=', ownerId)
    .where('bank_id', '=', bankId)
    .orderBy('created_at')
    .execute();

/** One of the owner's import jobs. */
const findJob = (db: Db, ownerId: string, jobId: string) =>
  db
    .selectFrom('import_job')
    .selectAll()
    .where('owner_id', '=', ownerId)
    .where('id', '=', jobId)
    .executeTakeFirst();

/** The owner's edition year of a source (M42); false when it is not theirs. */
async function setEditionYear(db: Db, ownerId: string, sourceId: string, year: number | null) {
  const done = await db
    .updateTable('source')
    .set({ edition_year: year })
    .where('owner_id', '=', ownerId)
    .where('id', '=', sourceId)
    .executeTakeFirst();
  return Number(done.numUpdatedRows) > 0;
}

/** The owner's source; undefined when it is not theirs. */
const findSource = (db: Db, ownerId: string, sourceId: string) =>
  db
    .selectFrom('source')
    .selectAll()
    .where('owner_id', '=', ownerId)
    .where('id', '=', sourceId)
    .executeTakeFirst();

/** Queues another job on an existing source (a re-check, DEC-33). */
const addJob = (db: Db, job: NewJob) => db.insertInto('import_job').values(job).execute();

/** Owner-scoped store of sources, import jobs and their per-page checkpoints. */
export function createImportRepository(db: Db) {
  return {
    create: (source: NewSource, job: NewJob) => create(db, source, job),
    addJob: (job: NewJob) => addJob(db, job),
    findJob: (ownerId: string, jobId: string) => findJob(db, ownerId, jobId),
    findSource: (ownerId: string, sourceId: string) => findSource(db, ownerId, sourceId),
    reportPages: (jobId: string) => reportPages(db, jobId),
    claimNext: (now: Date, leaseMs: number) => claimNext(db, now, leaseMs),
    renewLease: (jobId: string, claimId: string, until: Date) =>
      renewLease(db, jobId, claimId, until),
    queuePosition: (jobId: string, now: Date) => queuePosition(db, jobId, now),
    listQueue: (now: Date, limit: number) => listQueue(db, now, limit),
    update: (jobId: string, changes: JobChanges) =>
      db.updateTable('import_job').set(changes).where('id', '=', jobId).execute(),
    savePage: (page: NewPage) => savePage(db, page),
    pages: (jobId: string) =>
      db
        .selectFrom('import_page')
        .selectAll()
        .where('job_id', '=', jobId)
        .orderBy('page_no')
        .execute(),
    /** A retry reads failed pages again; pages already read are kept (M4.7). */
    forgetFailedPages: (jobId: string) =>
      db
        .deleteFrom('import_page')
        .where('job_id', '=', jobId)
        .where('status', '=', 'failed')
        .execute(),
    listSources: (ownerId: string, bankId: string) => listSources(db, ownerId, bankId),
    setEditionYear: (ownerId: string, sourceId: string, year: number | null) =>
      setEditionYear(db, ownerId, sourceId, year),
    runningJobOf: (sourceId: string) => runningJobOf(db, sourceId),
    forgetOriginal: (ownerId: string, sourceId: string) => forgetOriginal(db, ownerId, sourceId),
    setOriginalExpiry: (sourceId: string, at: Date | null) => setOriginalExpiry(db, sourceId, at),
    restoreOriginal: (ownerId: string, sourceId: string, blobKey: string) =>
      restoreOriginal(db, ownerId, sourceId, blobKey),
    expiredOriginals: (now: Date) => expiredOriginals(db, now),
    removeSource: (ownerId: string, sourceId: string) =>
      db.deleteFrom('source').where('owner_id', '=', ownerId).where('id', '=', sourceId).execute(),
    countPages: (jobId: string) => countPages(db, jobId),
    sourcesOfBank: (ownerId: string, bankId: string) => sourcesOfBank(db, ownerId, bankId),
    recentlyEnded: (ownerId: string, since: Date) => recentlyEnded(db, ownerId, since),
    latestJobIds: (ownerId: string, limit: number) => latestJobIds(db, ownerId, limit),
    pageOfSource: (ownerId: string, sourceId: string, page: number) =>
      pageOfSource(db, ownerId, sourceId, page),
  };
}

export type ImportRepository = ReturnType<typeof createImportRepository>;
