import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import type { AiProvider } from '../../src/server/capabilities/providers/domain/ai-provider.js';
import { permittedAi } from '../../src/server/capabilities/providers/domain/permitted-ai.js';
import {
  ClaimLost,
  fenced,
  stillClaimed,
  withClaim,
} from '../../src/server/capabilities/sources/adapters/claim-fence.js';
import { createImportRepository } from '../../src/server/capabilities/sources/adapters/import-repository.js';
import { queueFixtures } from '../support/import-queue.js';
import { useTestApp } from '../support/test-app.js';

// A2 worker fencing on the real database: two workers, one job. The one whose lease ran out
// writes nothing more and sends nothing more; a claim never lands in the middle of a write.

const app = useTestApp();
const LEASE_MS = 60_000;
const { account, queue } = queueFixtures(app);
const repo = () => createImportRepository(app.db());
const pagesDone = async (jobId: string) =>
  (
    await app
      .db()
      .selectFrom('import_job')
      .select('pages_done')
      .where('id', '=', jobId)
      .executeTakeFirstOrThrow()
  ).pages_done;

/** A job claimed by worker A, then by worker B once A's lease ran out. */
async function takenOver() {
  await app.db().deleteFrom('import_job').execute();
  const jobId = await queue(await account());
  const start = new Date();
  const a = await repo().claimNext(start, LEASE_MS);
  const b = await repo().claimNext(new Date(start.getTime() + LEASE_MS + 1000), LEASE_MS);
  expect([a?.id, b?.id]).toEqual([jobId, jobId]);
  expect(a?.claim_id).not.toBe(b?.claim_id);
  const claimOf = (job: typeof a) => ({ jobId, claimId: job?.claim_id ?? '' });
  return { jobId, a: claimOf(a), b: claimOf(b) };
}

describe('the worker that lost its import (A2 fencing)', () => {
  it('refuses every write and lease renewal of the worker that lost the job', async () => {
    const { jobId, a, b } = await takenOver();
    const asA = fenced(app.db(), a, createImportRepository);
    const asB = fenced(app.db(), b, createImportRepository);
    await expect(asA.update(jobId, { pages_done: 1 })).rejects.toBeInstanceOf(ClaimLost);
    await asB.update(jobId, { pages_done: 2 });
    await expect(asA.update(jobId, { pages_done: 3 })).rejects.toBeInstanceOf(ClaimLost);
    expect(await pagesDone(jobId)).toBe(2);
    expect(await repo().renewLease(jobId, a.claimId, new Date(Date.now() + LEASE_MS))).toBe(false);
    expect(await repo().renewLease(jobId, b.claimId, new Date(Date.now() + LEASE_MS))).toBe(true);
    expect([await stillClaimed(app.db(), a), await stillClaimed(app.db(), b)]).toEqual([
      false,
      true,
    ]);
  });

  it('sends no AI request for the worker that lost the job, and a late result is not saved', async () => {
    const { jobId, a } = await takenOver();
    const sent: string[] = [];
    const provider: AiProvider = {
      generate: (request) => {
        sent.push(request.name);
        return Promise.resolve({ ok: true, value: { ok: true } as never, usage: null });
      },
    };
    const permits = {
      allows: new Set(['verify'] as const),
      stillOwned: () => stillClaimed(app.db(), a),
    };
    const schema = z.object({ ok: z.boolean() });
    const request = {
      name: 'solve',
      capability: 'verify' as const,
      system: 's',
      parts: [],
      schema,
    };
    const reply = await permittedAi(provider, permits).generate(request);
    expect([reply.ok, sent]).toEqual([false, []]);
    const asA = fenced(app.db(), a, createImportRepository);
    await expect(asA.update(jobId, { ai_outcome: 'done' })).rejects.toBeInstanceOf(ClaimLost);
  });
});

describe('a claim and a write of two workers (A2 fencing)', () => {
  it('lets no claim land in the middle of a write: the next worker waits, then owns the job', async () => {
    await app.db().deleteFrom('import_job').execute();
    const jobId = await queue(await account());
    const start = new Date();
    const a = await repo().claimNext(start, LEASE_MS);
    const claimA = { jobId, claimId: a?.claim_id ?? '' };
    const later = new Date(start.getTime() + LEASE_MS + 1000);
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    let writing = () => {};
    const started = new Promise<void>((resolve) => (writing = resolve));
    const write = withClaim(app.db(), claimA, async (trx) => {
      writing();
      await held;
      await createImportRepository(trx).update(jobId, { pages_done: 5 });
    });
    await started;
    // Worker B skips the row A is writing (SKIP LOCKED) instead of taking it halfway.
    expect(await repo().claimNext(later, LEASE_MS)).toBeUndefined();
    release();
    await write;
    const b = await repo().claimNext(later, LEASE_MS);
    expect(b?.id).toBe(jobId);
    expect(await pagesDone(jobId)).toBe(5);
    const asA = fenced(app.db(), claimA, createImportRepository);
    await expect(asA.update(jobId, { pages_done: 6 })).rejects.toBeInstanceOf(ClaimLost);
  });

  it('a retried job belongs to no worker until it is claimed again', async () => {
    const { jobId, b } = await takenOver();
    await repo().update(jobId, { stage: 'queued', locked_until: null, claim_id: null });
    expect(await stillClaimed(app.db(), b)).toBe(false);
    const c = await repo().claimNext(new Date(), LEASE_MS);
    expect(c?.claim_id).toEqual(expect.any(String));
    expect(c?.claim_id).not.toBe(b.claimId);
  });
});
