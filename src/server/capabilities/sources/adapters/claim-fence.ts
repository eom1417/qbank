import type { Db } from '../../../platform/db/index.js';

// A2: worker fencing. A worker's writes for a job run in a short transaction that first holds the
// job row (FOR SHARE) while it still carries the worker's claim. Another worker's claim updates
// that row, so it waits for the write to finish, and every write after it is refused. No
// transaction is ever held across OCR or an AI request: each one wraps a single repository call.

/** A worker's claim of one import job. */
export interface Claim {
  jobId: string;
  claimId: string;
}

/** The job no longer carries this worker's claim: retried, cancelled or taken by another. */
export class ClaimLost extends Error {
  constructor(readonly jobId: string) {
    super(`import ${jobId} is no longer claimed by this worker`);
    this.name = 'ClaimLost';
  }
}

const holding = (db: Db, claim: Claim) =>
  db
    .selectFrom('import_job')
    .select('id')
    .where('id', '=', claim.jobId)
    .where('claim_id', '=', claim.claimId);

/** Runs `work` in one transaction that holds the job row while it carries the claim. */
export function withClaim<T>(db: Db, claim: Claim, work: (trx: Db) => Promise<T>): Promise<T> {
  return db.transaction().execute(async (trx) => {
    if (!(await holding(trx, claim).forShare().executeTakeFirst()))
      throw new ClaimLost(claim.jobId);
    return work(trx);
  });
}

/** Whether the job still carries the claim (checked before an AI request is sent). */
export const stillClaimed = async (db: Db, claim: Claim) =>
  (await holding(db, claim).executeTakeFirst()) !== undefined;

type Method = (...args: unknown[]) => Promise<unknown>;

/**
 * The repository `make` builds, each of its calls fenced by the claim: run by a repository on
 * the call's own transaction. Every method of such a repository returns a promise.
 */
export function fenced<T extends object>(db: Db, claim: Claim, make: (db: Db) => T): T {
  return new Proxy(make(db), {
    get(target, key) {
      if (typeof Reflect.get(target, key) !== 'function') return Reflect.get(target, key);
      return (...args: unknown[]) =>
        withClaim(db, claim, (trx) => (Reflect.get(make(trx), key) as Method)(...args));
    },
  });
}
