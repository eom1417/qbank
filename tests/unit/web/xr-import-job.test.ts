import { describe, expect, it } from 'vitest';
import type { ImportResponse } from '../../../src/contracts/sources.js';
import {
  canCancel,
  canRetry,
  jobCounts,
  jobStatus,
  jobSteps,
} from '../../../src/web/capabilities/sources/xr/job-view.js';

const job = (patch: Partial<ImportResponse>): ImportResponse => ({
  id: '00000000-0000-4000-8000-000000000001',
  sourceId: '00000000-0000-4000-8000-000000000002',
  bankId: '00000000-0000-4000-8000-000000000003',
  fileName: 'book.pdf',
  stage: 'reading',
  pagesTotal: 40,
  pagesDone: 12,
  queuePosition: null,
  questionsFound: 0,
  questionsReview: 0,
  aiOutcome: null,
  aiDetail: null,
  steps: [],
  detectionIssues: [],
  errorCode: null,
  ai: null,
  createdAt: '2026-12-01T10:00:00.000Z',
  finishedAt: null,
  pages: [],
  outcome: null,
  ...patch,
});

describe('an import job in the queue (S-15, S-16, BE-22)', () => {
  it('says its status only from the stage the server keeps', () => {
    expect(jobStatus(job({ stage: 'queued', queuePosition: 2 }))).toBe('waiting');
    expect(jobStatus(job({ stage: 'queued', queuePosition: null }))).toBe('running');
    expect(jobStatus(job({ stage: 'reading' }))).toBe('running');
    expect(jobStatus(job({ stage: 'needs_review' }))).toBe('partial');
    expect(jobStatus(job({ stage: 'partial_failure' }))).toBe('partial');
    expect(jobStatus(job({ stage: 'completed' }))).toBe('done');
    expect(jobStatus(job({ stage: 'failed' }))).toBe('failed');
  });

  it('is paused only while it waits for the subscription', () => {
    const ai = {
      instanceId: 'codex',
      model: null,
      enhance: {
        verifyAnswers: false,
        completeOptions: 0 as const,
        polishText: false,
        topicReview: false,
        explainOptions: false,
        updateNotes: false,
        classify: false,
        duplicates: false,
      },
      models: {},
      mode: 'pipeline' as const,
      usage: [],
      resumesAt: '2026-12-01T14:00:00.000Z',
      tier: null,
      pipeline: null,
    };
    expect(jobStatus(job({ ai }))).toBe('paused');
    expect(canCancel(job({ ai }))).toBe(true);
    expect(canCancel(job({ stage: 'queued', queuePosition: 0 }))).toBe(true);
    expect(canCancel(job({ stage: 'reading' }))).toBe(false);
  });
});

describe('what an import job may do and shows (S-16)', () => {
  it('counts from the saved questions once ended, never inventing a ready count', () => {
    expect(jobCounts(job({ questionsFound: 10, questionsReview: 3 }))).toEqual({
      found: 10,
      held: 3,
      ready: 7,
    });
    const outcome = {
      operation: 'import' as const,
      retried: false,
      questions: 9,
      ready: 5,
      held: 4,
      excluded: 0,
      setAside: 0,
      notFoundAgain: 0,
      withSourceAnswer: 8,
      withExplanation: 0,
      withPictures: 0,
      aiChanged: 0,
      heldReasons: [],
    };
    expect(jobCounts(job({ stage: 'needs_review', outcome }))).toEqual({
      found: 9,
      held: 4,
      ready: 5,
    });
  });

  it('retries only failed imports', () => {
    expect(canRetry(job({ stage: 'failed' }))).toBe(true);
    expect(canRetry(job({ stage: 'partial_failure' }))).toBe(true);
    expect(canRetry(job({ stage: 'completed' }))).toBe(false);
  });

  it("shows the server's steps, the stages ahead while waiting, and none for an ended job without steps", () => {
    const steps = [
      { step: 'read' as const, status: 'running' as const, done: 3, total: 9, note: null },
    ];
    expect(jobSteps(job({ steps }))).toEqual([{ id: 'read', state: 'now', done: 3, total: 9 }]);
    expect(jobSteps(job({ stage: 'queued', queuePosition: 0 })).map((s) => s.state)).toEqual(
      Array(6).fill('todo'),
    );
    expect(jobSteps(job({ stage: 'completed' }))).toEqual([]);
  });
});
