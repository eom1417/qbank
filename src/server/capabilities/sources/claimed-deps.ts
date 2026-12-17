import type { Db } from '../../platform/db/index.js';
import type { Questions } from '../questions/index.js';
import type { JobRow } from './adapters/import-repository.js';
import { createImportRepository } from './adapters/import-repository.js';
import { createBlockRepository } from './adapters/import-blocks.js';
import { createStepCache } from './adapters/step-cache.js';
import { fenced, stillClaimed, type Claim } from './adapters/claim-fence.js';
import type { SourcesDeps } from './use-cases/deps.js';

/** What fencing needs besides the deps: the database and the questions on a transaction. */
export interface FenceSettings {
  db: Db;
  newId: () => string;
  /** The questions' interface on a given database handle (the fenced write's transaction). */
  questionsOn: (db: Db) => Questions;
}

/**
 * The deps a worker runs one claimed job with (A2): every write of the job, its pages, units,
 * cached steps and questions is fenced by the claim, and its AI sends nothing once the claim is
 * gone, so a late result of a worker that lost the job is never written or paid for again.
 */
export function claimedDeps(deps: SourcesDeps, settings: FenceSettings, job: JobRow): SourcesDeps {
  if (!job.claim_id) throw new Error(`import ${job.id} was not claimed`);
  const claim: Claim = { jobId: job.id, claimId: job.claim_id };
  const { db, newId } = settings;
  const stillOwned = () => stillClaimed(db, claim);
  return {
    ...deps,
    imports: fenced(db, claim, createImportRepository),
    blocks: fenced(db, claim, (on) => createBlockRepository(on, newId)),
    steps: fenced(db, claim, createStepCache),
    questions: fenced(db, claim, settings.questionsOn),
    ai: {
      ...deps.ai,
      openOwned: (ownerId, target, permits) =>
        deps.ai.openOwned(ownerId, target, { ...permits, stillOwned }),
    },
  };
}
