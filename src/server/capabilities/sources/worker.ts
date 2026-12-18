import type { JobRow } from './adapters/import-repository.js';
import { ClaimLost } from './adapters/claim-fence.js';
import type { SourcesDeps } from './use-cases/deps.js';
import { LEASE_MS } from './use-cases/read-pages.js';
import { runImport } from './use-cases/run-import.js';

/**
 * Erases originals whose stated period is over (DEC-13); their questions stay. The pipeline's
 * temporary data goes too (Q23): the units kept for review, and the cached AI steps once their
 * 7 days are over. A step is keyed by its owner and content, not by the job, so it is shared by
 * resumed and repeated imports; its 7-day expiry is the bound, also after the original is gone.
 */
async function purgeExpired(deps: SourcesDeps) {
  for (const source of await deps.imports.expiredOriginals(deps.clock.now())) {
    await deps.imports.forgetOriginal(source.owner_id, source.id);
    // The units kept for review go with their original (Q23).
    await deps.blocks.forgetSource(source.id);
    if (source.blob_key) await deps.blobs.remove(source.blob_key);
  }
  await deps.blocks.purgeExpired(deps.clock.now());
  await deps.steps.purgeExpired(deps.clock.now());
}

/** The deps one claimed job runs with: fenced by its claim (A2), or as they are in a unit test. */
export type ClaimedDeps = (job: JobRow) => SourcesDeps;

/**
 * Runs one claimed job while renewing its lease, so a long stage (OCR of a scan, an AI step)
 * is never taken again by another slot as if its worker had crashed. Renewal only extends, and
 * only while the job carries this claim; a worker that lost it stops writing (A2 fencing).
 */
async function runLeased(deps: SourcesDeps, claimed: ClaimedDeps, job: JobRow) {
  const renew = () =>
    void deps.imports
      .renewLease(job.id, job.claim_id ?? '', new Date(deps.clock.now().getTime() + LEASE_MS))
      .then((held) => held || deps.log.error({ jobId: job.id }, 'import claim lost'))
      .catch((err: unknown) => deps.log.error({ jobId: job.id, err }, 'lease renewal failed'));
  const timer = setInterval(renew, LEASE_MS / 3);
  try {
    await runImport(claimed(job), job);
  } catch (error) {
    if (!(error instanceof ClaimLost)) throw error;
    deps.log.error({ jobId: job.id }, 'import left to its new claim');
  } finally {
    clearInterval(timer);
  }
}

/** One worker slot: runs jobs until none is runnable for it; returns how many it ran. */
async function runSlot(deps: SourcesDeps, claimed: ClaimedDeps): Promise<number> {
  let ran = 0;
  for (;;) {
    const job = await deps.imports.claimNext(deps.clock.now(), LEASE_MS);
    if (!job) return ran;
    await runLeased(deps, claimed, job);
    ran += 1;
  }
}

/** Runs every runnable job now on every slot, after the original sweep; returns how many ran. */
async function drain(deps: SourcesDeps, claimed: ClaimedDeps): Promise<number> {
  await purgeExpired(deps);
  const slots = Array.from({ length: deps.workers }, () => runSlot(deps, claimed));
  return (await Promise.all(slots)).reduce((sum, ran) => sum + ran, 0);
}

/**
 * Runs queued imports from the durable job table (M4.3), up to `deps.workers` at once and never
 * two of one account (M31, B2: the claim is fair across accounts). A job interrupted by a
 * restart is taken again when its lease runs out and resumes from its page checkpoints.
 */
export function createImportWorker(
  deps: SourcesDeps,
  pollMs = 2000,
  claimed: ClaimedDeps = () => deps,
) {
  let timer: NodeJS.Timeout | null = null;
  let sweeping = false;
  let active = 0;

  /** Starts a slot for each free worker; a slot ends when nothing is runnable for it. */
  function fill() {
    while (active < deps.workers) {
      active += 1;
      void runSlot(deps, claimed)
        .catch(() => 0)
        .finally(() => (active -= 1));
    }
  }

  async function tick() {
    if (sweeping) return;
    sweeping = true;
    try {
      await purgeExpired(deps);
    } finally {
      sweeping = false;
    }
    fill();
  }

  return {
    drain: () => drain(deps, claimed),
    start() {
      timer ??= setInterval(() => void tick().catch(() => undefined), pollMs);
      timer.unref();
    },
    stop() {
      if (timer) clearInterval(timer);
      timer = null;
    },
  };
}
