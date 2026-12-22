import type { Page } from '@playwright/test';
import { NO_ENHANCEMENTS } from '../../src/contracts/ai-capabilities.js';

// What only a signed-in AI provider can produce, answered in the contract's shape: its state, and
// an import it read. No test account of a real provider exists; everything else is the real API.

/** The providers state as the kit reports it, with one signed-in provider (`extra` adds to it). */
export async function mockReadyProvider(page: Page, extra: Record<string, unknown> = {}) {
  const provider = {
    ...{ instanceId: 'claudeAgent', driver: 'claudeAgent', displayName: 'Claude' },
    ...{ enabled: true, installed: true, version: '2', status: 'ready' },
    ...{ auth: { status: 'authenticated' }, models: [] },
    ...extra,
  };
  // The screens that list models ask with `?peek=1` (DEC-35): the same state, any query.
  await page.route(
    (url) => url.pathname === '/api/providers/state',
    (route) => route.fulfill({ json: { providers: [provider], settings: {} } }),
  );
}

const id = (n: number) => `00000000-0000-4000-8000-0000000000a${n}`;

/** An import that ended, before what its AI did is added. */
const ended = {
  ...{ id: id(1), sourceId: id(2), bankId: id(3), fileName: 'synthetic.pdf' },
  ...{ stage: 'needs_review', pagesTotal: 3, pagesDone: 3, queuePosition: null },
  ...{ questionsFound: 4, questionsReview: 2, steps: [], aiDetail: null, detectionIssues: [] },
  ...{ errorCode: null, createdAt: '2026-11-17T10:00:00.000Z' },
  ...{ finishedAt: '2026-11-17T10:05:00.000Z', pages: [] },
};

/** Its AI stopped at the subscription limit (M27). */
export const stoppedJob = { ...ended, aiOutcome: 'no_quota', ai: null };

/** Read by the pipeline with the strong models, of a kind of document not measured yet (Q59). */
export const pipelineJob = {
  ...ended,
  aiOutcome: 'done',
  ai: {
    ...{ instanceId: 'claudeAgent', model: null, enhance: NO_ENHANCEMENTS, models: {} },
    ...{ mode: 'pipeline', usage: [], resumesAt: null, tier: 'strong' },
    pipeline: { family: 'printed_key', measured: false, unknownPages: [3] },
  },
  // M50: what the file holds now, counted from its saved questions.
  outcome: {
    ...{ operation: 'import', retried: false, questions: 4, ready: 2, held: 2, excluded: 0 },
    ...{ setAside: 0, notFoundAgain: 0, withSourceAnswer: 4, withExplanation: 4 },
    ...{ withPictures: 0, aiChanged: 0 },
    heldReasons: [{ reason: 'mark_unclear', count: 2 }],
  },
};

/** The import's own answers, for the job screen. */
export async function mockJob(page: Page, job: typeof stoppedJob | typeof pipelineJob) {
  await page.route(`**/api/imports/${job.id}`, (route) => route.fulfill({ json: job }));
  await page.route(`**/api/imports/${job.id}/media`, (route) =>
    route.fulfill({ json: { media: [] } }),
  );
  await page.route(`**/api/banks/${job.bankId}/sources`, (route) =>
    route.fulfill({ json: { sources: [] } }),
  );
}

const box = (y: number) => ({ x0: 60, y0: y, x1: 400, y1: y + 14 });

function unit(n: number, role: string, text: string | null, editable = true) {
  const picture = text === null;
  return {
    ...{ unitId: `p1-u${n}`, box: box(80 + n * 30), text, role, editable },
    ...{ kind: picture ? 'image' : 'text_line', imageClass: picture ? 'figure' : null },
  };
}

const UNITS = [
  unit(0, 'stem', '1) Which synthetic test comes first?'),
  unit(1, 'option:A', 'A. Chest film'),
  unit(2, 'option:B', 'B. Blood count'),
  unit(3, 'dropped', 'A blood count is quick in this example.'),
  unit(4, 'picture:question', null),
  unit(5, 'stem', '2) Another question', false),
];

/** The roles the pickers offer for a question with options A and B. */
const PICTURE_ROLES = ['question', 'option:A', 'option:B', 'explanation'].map(
  (r) => `picture:${r}`,
);
const REST = ['case', 'filler', 'dropped'];
const CHOICES = {
  text: ['stem', 'option:A', 'option:B', 'option:C', 'explanation', ...REST],
  picture: [...PICTURE_ROLES, ...REST],
};

/** One page as the pipeline read it: the question's parts, a picture, another question's line. */
export const pageReading = (questionId: string, version: number) => ({
  ...{ questionId, version, available: true, choices: CHOICES },
  pages: [{ page: 1, width: 595, height: 842, imageUrl: null, units: UNITS }],
});
