import { expect, it } from 'vitest';
import type { JobRow } from '../../../src/server/capabilities/sources/adapters/import-repository.js';
import type { SourcesDeps } from '../../../src/server/capabilities/sources/use-cases/deps.js';
import { importOutcome } from '../../../src/server/capabilities/sources/use-cases/import-outcome.js';

// M50: a re-check of the saved questions never reads the book again, and the report says so.

const question = (id: string, over: object = {}) => ({
  id,
  status: 'eligible',
  review_reasons: [],
  answer_provenance: 'source',
  explanation: 'Because.',
  ai_changes: [],
  copied_from: null,
  ...over,
});

const deps = {
  questions: {
    questionsOfSource: async () => [
      question('a'),
      question('b', {
        status: 'needs_review',
        review_reasons: ['options_missing'],
        ai_changes: ['polished'],
      }),
      question('c', { status: 'archived' }),
      question('d', { copied_from: 'a' }),
      question('e', { status: 'excluded' }),
    ],
    mediaOfSource: async () => [{ question_id: 'a' }],
  },
} as unknown as SourcesDeps;

const job = (over: Partial<JobRow>) =>
  ({
    owner_id: 'o',
    source_id: 's',
    stage: 'needs_review',
    ai_mode: 'recheck',
    attempts: 1,
    ...over,
  }) as JobRow;

it('says a re-check did not read the book, and counts only the file own questions', async () => {
  expect(await importOutcome(deps, job({}))).toEqual({
    operation: 'recheck',
    retried: false,
    questions: 2,
    ready: 1,
    held: 1,
    excluded: 1,
    setAside: 1,
    notFoundAgain: 0,
    withSourceAnswer: 2,
    withExplanation: 2,
    withPictures: 1,
    aiChanged: 1,
    heldReasons: [{ reason: 'options_missing', count: 1 }],
  });
});

it('has nothing to say while the import runs or after it failed', async () => {
  expect(await importOutcome(deps, job({ stage: 'reading' as JobRow['stage'] }))).toBeNull();
  expect(await importOutcome(deps, job({ stage: 'failed' }))).toBeNull();
});
