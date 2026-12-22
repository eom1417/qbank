import { describe, expect, it } from 'vitest';
import type { ImportResponse } from '../../../src/contracts/sources.js';
import { importShare, pollDelay } from '../../../src/web/capabilities/sources/import-progress.js';

// M51: a share only where measurable, and a poll that keeps trying after a network failure.

const job = (over: Partial<ImportResponse>) =>
  ({ stage: 'reading', pagesTotal: 0, pagesDone: 0, steps: [], ...over }) as ImportResponse;
const step = (status: string, done: number, total: number) =>
  ({ step: 'verify', status, done, total, note: null }) as ImportResponse['steps'][number];

describe('import share (M51)', () => {
  it('counts pages while the file is read', () => {
    expect(importShare(job({ pagesTotal: 40, pagesDone: 10 }))).toEqual({
      ...{ percent: 25, done: 10, total: 40, of: 'pages' },
    });
  });

  it('counts the running step once the pages are read', () => {
    const steps = [step('done', 5, 5), step('running', 3, 12)];
    const share = importShare(job({ stage: 'verifying', pagesTotal: 40, pagesDone: 40, steps }));
    expect(share).toEqual({ percent: 25, done: 3, total: 12, of: 'verify' });
  });

  it('claims no share when nothing measurable runs', () => {
    expect(importShare(job({ stage: 'queued' })).percent).toBeNull();
    const steps = [step('running', 0, 0)];
    expect(importShare(job({ stage: 'matching', steps })).percent).toBeNull();
  });

  it('stays under 100 while a full step still runs (DF-28)', () => {
    const steps = [step('running', 12, 12)];
    expect(importShare(job({ stage: 'verifying', steps })).percent).toBe(99);
  });

  it('is whole once the import ended, whatever its outcome', () => {
    expect(importShare(job({ stage: 'needs_review' })).percent).toBe(100);
    expect(importShare(job({ stage: 'failed' })).percent).toBe(100);
  });
});

describe('poll after a network failure (M51)', () => {
  it('waits longer after each failure, never past 30 seconds, and never stops', () => {
    expect([0, 1, 2, 3, 10, 100].map(pollDelay)).toEqual([2000, 4000, 8000, 16000, 30000, 30000]);
  });
});
