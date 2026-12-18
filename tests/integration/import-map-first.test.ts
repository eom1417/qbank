import { describe, expect, it, vi } from 'vitest';
import { ownerWithBank } from '../support/client.js';
import { runImports, uploadFile } from '../support/imports.js';
import { usePipelineFile } from '../support/pipeline-import.js';
import { useTestApp } from '../support/test-app.js';

// DEC-54 §4, on the application path (upload → worker → saved questions): the map is made first,
// from the survey, before any page is read in detail or any line given a role; the survey's
// text layer is the reading's (read once); and the map decides what the detection extracts. The
// book names each question only after its options ("Question: N"): the generic rules alone
// read twelve fragments from its six questions.

const seen = vi.hoisted(() => ({
  calls: [] as string[],
  unsettled: false,
  guided: [] as boolean[],
}));

vi.mock('../../src/server/capabilities/sources/adapters/survey.js', async (real) => {
  const own =
    await real<typeof import('../../src/server/capabilities/sources/adapters/survey.js')>();
  return {
    surveyFile: (...args: Parameters<typeof own.surveyFile>) => {
      seen.calls.push('survey');
      return own.surveyFile(...args);
    },
  };
});

vi.mock('../../src/server/capabilities/sources/use-cases/map-document.js', async (real) => {
  type Own = typeof import('../../src/server/capabilities/sources/use-cases/map-document.js');
  const own = await real<Own>();
  return {
    mapDocument: async (...args: Parameters<Own['mapDocument']>) => {
      seen.calls.push('map');
      const run = await own.mapDocument(...args);
      if (!seen.unsettled) return run;
      // A map that settles nothing: every section left to the generic rules.
      const sections = run.map.sections.map((section) => ({ ...section, pattern: null }));
      return { ...run, map: { ...run.map, sections } };
    },
  };
});

vi.mock('../../src/server/capabilities/sources/adapters/readers.js', async (real) => {
  type Own = typeof import('../../src/server/capabilities/sources/adapters/readers.js');
  const own = await real<Own>();
  return {
    ...own,
    readTextLayer: (...args: Parameters<Own['readTextLayer']>) => {
      seen.calls.push('text_layer');
      return own.readTextLayer(...args);
    },
  };
});

vi.mock('../../src/server/capabilities/sources/use-cases/read-pages.js', async (real) => {
  type Own = typeof import('../../src/server/capabilities/sources/use-cases/read-pages.js');
  const own = await real<Own>();
  return {
    ...own,
    readPages: (...args: Parameters<Own['readPages']>) => {
      seen.calls.push('read_pages');
      return own.readPages(...args);
    },
  };
});

vi.mock('../../src/server/capabilities/sources/detection/roles/classify-lines.js', async (real) => {
  type Own =
    typeof import('../../src/server/capabilities/sources/detection/roles/classify-lines.js');
  const own = await real<Own>();
  return {
    classifyLines: (...args: Parameters<Own['classifyLines']>) => {
      seen.calls.push('roles');
      seen.guided.push(args[1] !== undefined && args[1](1) !== null);
      return own.classifyLines(...args);
    },
  };
});

const app = useTestApp();
const book = usePipelineFile('map-unnumbered');

/** The book imported with no AI; its saved questions, its report and the calls in order. */
async function imported() {
  seen.calls.length = 0;
  seen.guided.length = 0;
  const { owner, bankId } = await ownerWithBank(app());
  const started = await uploadFile(app(), owner.cookie(), bankId, book());
  expect(started.statusCode).toBe(201);
  const job = started.json() as { id: string; sourceId: string };
  await runImports(app());
  const questions = await app
    .db()
    .selectFrom('question')
    .select(['source_number', 'status', 'answer_letter as answer'])
    .where('source_id', '=', job.sourceId)
    .orderBy('source_seq')
    .execute();
  const report = (await owner.get(`/api/imports/${job.id}`)).json();
  return { questions, report, calls: [...seen.calls] };
}

describe('the map is made first and directs the import (DEC-54)', { timeout: 120_000 }, () => {
  it('surveys and maps the book before reading pages or giving lines roles', async () => {
    const { calls, report } = await imported();
    expect(calls.indexOf('survey')).toBe(0);
    expect(calls.indexOf('map')).toBeLessThan(calls.indexOf('read_pages'));
    expect(calls.indexOf('read_pages')).toBeLessThan(calls.indexOf('roles'));
    // The survey's text layer is the reading's: the file's text is read once.
    expect(calls.filter((call) => call === 'text_layer')).toHaveLength(1);
    expect(seen.guided[0]).toBe(true);
    expect(report.steps[0]).toMatchObject({ step: 'map', status: 'done' });
  });

  it('reads each question the map settles, numbered by its printed reference', async () => {
    seen.unsettled = false;
    const { questions } = await imported();
    expect(questions.map((q) => q.source_number)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(questions.map((q) => q.answer)).toEqual(['B', 'C', 'A', 'B', 'A', 'C']);
    expect(questions.map((q) => q.status)).toEqual(Array(6).fill('eligible'));
  });

  it('reads the same book differently when the map settles nothing', async () => {
    seen.unsettled = true;
    const { questions } = await imported();
    seen.unsettled = false;
    // Each printed answer is cut off from its question by the "Question: N" read as a label.
    expect(questions.map((q) => q.answer)).not.toEqual(['B', 'C', 'A', 'B', 'A', 'C']);
    expect(questions.filter((q) => q.answer === null).length).toBeGreaterThan(0);
    expect(questions.filter((q) => q.status === 'eligible')).toHaveLength(0);
  });
});
