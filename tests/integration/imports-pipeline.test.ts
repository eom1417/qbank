import { describe, expect, it } from 'vitest';
import { NO_ENHANCEMENTS, type StepReport } from '../../src/contracts/sources.js';
import { ownerWithBank } from '../support/client.js';
import { FAKE_INSTANCES } from '../support/fake-ai-host.js';
import { runImports } from '../support/imports.js';
import { usePipelineWorld } from '../support/pipeline-import.js';
import { answer, itemAt, startTutor } from '../support/study.js';

// M34 P5 end to end on a synthetic PDF and the fake AI host: the pipeline saves questions with
// their pictures' places, the case and the tags; explanation pictures wait for the reveal; no
// AI means no import (Z4); a full subscription pauses and resumes from the step cache (Q16).

const { fake, app, clock, db, startImport } = usePipelineWorld();

/** The lesson sheets the fake host was asked (D4.mark), whatever their answer. */
const lessonAsks = () =>
  fake().asks.filter((ask) => /The image has \d+ cells/.test(ask.body.prompt ?? '')).length;

async function startPipeline(fields: Record<string, string> = {}) {
  const { owner, bankId, started } = await startImport(fields);
  expect(started.statusCode).toBe(201);
  const job = started.json() as { id: string; sourceId: string };
  const report = async () => (await owner.get(`/api/imports/${job.id}`)).json();
  return { owner, bankId, job, report };
}

const questionsOf = (sourceId: string) =>
  db()
    .selectFrom('question')
    .select(['id', 'source_number', 'case_id', 'status'])
    .where('source_id', '=', sourceId)
    .orderBy('source_seq')
    .execute();

const placementsOf = (sourceId: string) =>
  db()
    .selectFrom('media')
    .innerJoin('question', 'question.id', 'media.question_id')
    .select(['media.id', 'media.placement', 'question.source_number as number'])
    .where('media.source_id', '=', sourceId)
    .orderBy('question.source_seq')
    .execute();

describe('a pipeline import (M34 P5)', () => {
  it('saves the questions with their pictures placed, the shared case and the tags', async () => {
    const { job, report } = await startPipeline();
    await runImports(app());
    const done = await report();
    expect(done.stage).toBe('needs_review');
    expect(done.errorCode).toBeNull();
    expect(done.questionsFound).toBe(3);
    const questions = await questionsOf(job.sourceId);
    expect(questions.map((q) => q.source_number)).toEqual([1, 2, 3]);
    const places = await placementsOf(job.sourceId);
    // Q85: the film the stem points to is a guess of place, so it stays hidden until the reveal.
    expect(places.map((p) => [p.number, p.placement])).toEqual([
      [1, 'explanation'],
      [2, 'explanation'],
    ]);
    const [first, second, third] = questions;
    expect(first?.case_id).toBeTruthy();
    expect(second?.case_id).toBe(first?.case_id);
    expect(third?.case_id).toBeNull();
    const tags = await db()
      .selectFrom('question_tag')
      .innerJoin('tag', 'tag.id', 'question_tag.tag_id')
      .select(['tag.name', 'question_tag.origin', 'question_tag.question_id'])
      .where('question_tag.question_id', '=', first?.id ?? '')
      .execute();
    expect(tags.map((t) => [t.name, t.origin]).sort()).toEqual([
      ['exam:Part II', 'import'],
      ['year:2019', 'import'],
    ]);
  });

  it('reports the lesson tokens, estimated when the provider gives none, and the review', async () => {
    const { report } = await startPipeline();
    await runImports(app());
    const { ai, questionsReview } = await report();
    expect(ai.mode).toBe('pipeline');
    expect(ai.usage).toEqual([
      expect.objectContaining({ lesson: 'D4.mark', model: 'claude-haiku-5-5', estimated: true }),
    ]);
    expect(ai.usage[0].calls).toBe(1);
    expect(ai.usage[0].inputTokens).toBeGreaterThan(0);
    expect(questionsReview).toBeGreaterThanOrEqual(0);
  });
});

describe('a pipeline import in study', () => {
  it('shows an explanation picture only with the solution (Z1)', async () => {
    const { owner, bankId, job } = await startPipeline();
    await runImports(app());
    const questions = await questionsOf(job.sourceId);
    expect(questions[0]?.status).toBe('eligible');
    const eligible = questions.filter((q) => q.status === 'eligible').length;
    const [explanation] = (await placementsOf(job.sourceId)).filter(
      (p) => p.placement === 'explanation',
    );
    const session = await startTutor(owner, bankId, eligible);
    for (let position = 0; position < eligible; position++) {
      const before = await itemAt(owner, session, position);
      if (before.statusCode !== 200) throw new Error(before.body);
      if (!String(before.json().stem).includes('Which test comes first')) continue;
      expect(JSON.stringify(before.json())).not.toContain(explanation?.id);
      const after = (await answer(owner, session, position, ['B'])).json();
      expect(after.solution.pictureIds).toEqual([explanation?.id]);
      return;
    }
    throw new Error('the keyed question was not in the session');
  });
});

describe('no silent fallback (Z4)', () => {
  it('fails a job whose provider is gone, with no question read by the rules', async () => {
    const { job, report } = await startPipeline();
    await db()
      .updateTable('import_job')
      .set({ ai_provider_id: 'fake-gone' })
      .where('id', '=', job.id)
      .execute();
    await runImports(app());
    expect(await report()).toMatchObject({ stage: 'failed', errorCode: 'ai_not_ready' });
    expect(await questionsOf(job.sourceId)).toEqual([]);
  });

  // M36 Q115: a refusal no longer throws the file away: what the file prints is kept, and what
  // needed the AI waits in review; the report says the AI stopped and a retry finishes it.
  it('keeps the file when its provider refuses, sending what needed the AI to review', async () => {
    const { job, report } = await startPipeline();
    fake().refusing.add(FAKE_INSTANCES.lesson);
    try {
      await runImports(app());
    } finally {
      fake().refusing.delete(FAKE_INSTANCES.lesson);
    }
    const stopped = await report();
    expect(stopped).toMatchObject({ stage: 'needs_review', errorCode: 'ai_stopped' });
    expect(stopped.aiOutcome).toBe('invalid_key');
    // The provider's own words, not only its class: what to fix is in them (M36 Q119).
    expect(stopped.aiDetail).toBe('signed out');
    const saved = await questionsOf(job.sourceId);
    expect(saved.length).toBeGreaterThan(0);
    expect(saved.some((question) => question.status === 'needs_review')).toBe(true);
  });
});

describe('a full subscription (Q16)', () => {
  it('pauses the job, resumes it later, and never pays for a finished lesson twice', async () => {
    const { owner, job, report } = await startPipeline();
    fake().exhausted.add(FAKE_INSTANCES.lesson);
    const asked = lessonAsks();
    await runImports(app());
    fake().exhausted.delete(FAKE_INSTANCES.lesson);
    const paused = await report();
    expect(paused.stage).toBe('extracting');
    expect(paused.aiOutcome).toBe('no_quota');
    expect(Date.parse(paused.ai.resumesAt)).toBe(clock.now().getTime() + 60 * 60_000);
    expect(await questionsOf(job.sourceId)).toEqual([]);
    expect(lessonAsks() - asked).toBe(1);

    await runImports(app());
    expect((await report()).stage).toBe('extracting');
    clock.advance(61 * 60_000);
    await runImports(app());
    const resumed = await report();
    expect(resumed.stage).toBe('needs_review');
    expect(resumed.ai.resumesAt).toBeNull();
    expect(lessonAsks() - asked).toBe(2);

    await owner.post(`/api/imports/${job.id}/retry`, {});
    await runImports(app());
    expect((await report()).stage).toBe('needs_review');
    expect(lessonAsks() - asked).toBe(2);
  });
});

/** Runs the queue once with the subscription used up. */
async function runExhausted() {
  fake().exhausted.add(FAKE_INSTANCES.lesson);
  try {
    await runImports(app());
  } finally {
    fake().exhausted.delete(FAKE_INSTANCES.lesson);
  }
}

describe('a long pause (Q16)', () => {
  it('fails with no_quota once the job has waited more than 7 days in all', async () => {
    const { job, report } = await startPipeline();
    await runExhausted();
    const first = await db()
      .selectFrom('import_job')
      .select('paused_ms')
      .where('id', '=', job.id)
      .executeTakeFirstOrThrow();
    expect(first.paused_ms).toBe(60 * 60_000);
    await db()
      .updateTable('import_job')
      .set({ paused_ms: 7 * 24 * 60 * 60_000 - 30 * 60_000 })
      .where('id', '=', job.id)
      .execute();
    clock.advance(61 * 60_000);
    await runExhausted();
    const failed = await report();
    expect(failed).toMatchObject({ stage: 'failed', errorCode: 'no_quota', aiOutcome: 'no_quota' });
    expect(failed.finishedAt).not.toBeNull();
    expect(failed.ai.resumesAt).toBeNull();
    expect(await questionsOf(job.sourceId)).toEqual([]);
  });

  it('lets the owner cancel a paused import, and nobody else', async () => {
    const { owner, bankId, job, report } = await startPipeline();
    await runExhausted();
    expect((await report()).ai.resumesAt).not.toBeNull();
    const stranger = (await ownerWithBank(app())).owner;
    expect((await stranger.delete(`/api/imports/${job.id}`)).statusCode).toBe(404);
    expect((await owner.delete(`/api/imports/${job.id}`)).statusCode).toBe(204);
    expect((await owner.get(`/api/imports/${job.id}`)).statusCode).toBe(404);
    expect((await owner.get(`/api/banks/${bankId}/sources`)).json().sources).toEqual([]);
  });

  it('still refuses to cancel an import that ended', async () => {
    const { owner, job } = await startPipeline();
    await runImports(app());
    expect((await owner.delete(`/api/imports/${job.id}`)).statusCode).toBe(409);
  });
});

/** The import card's steps (M39, M41). */
const stepsOf = (report: { steps: unknown }) => report.steps as StepReport[];

describe('an import honours the improvements chosen (M41, DEC-45 replaces Z2)', () => {
  it('polishes and completes options when asked, and reports the step', async () => {
    const asked = { ...NO_ENHANCEMENTS, completeOptions: 5, polishText: true };
    const before = fake().asks.length;
    const { report } = await startPipeline({ aiEnhance: JSON.stringify(asked) });
    await runImports(app());
    const done = await report();
    expect(done.ai.enhance).toMatchObject({ polishText: true, completeOptions: 5 });
    const prompts = fake()
      .asks.slice(before)
      .map((ask) => ask.body.prompt ?? '');
    const organizing = prompts.filter((prompt) => prompt.includes('You organize exam questions'));
    expect(organizing.some((prompt) => prompt.includes('written clearly'))).toBe(true);
    expect(organizing.some((prompt) => prompt.includes('so it has 5'))).toBe(true);
    expect(stepsOf(done).find((step) => step.step === 'improve')).toMatchObject({ status: 'done' });
  });

  it('only recovers structure when nothing is chosen, and says each step was off', async () => {
    const before = fake().asks.length;
    const { report } = await startPipeline({ aiEnhance: JSON.stringify(NO_ENHANCEMENTS) });
    await runImports(app());
    const done = await report();
    const prompts = fake()
      .asks.slice(before)
      .map((ask) => ask.body.prompt ?? '');
    // Organizing a question that needs it is recovery, not an improvement: never a new word.
    const organizing = prompts.filter((prompt) => prompt.includes('You organize exam questions'));
    expect(organizing.filter((prompt) => prompt.includes('written clearly'))).toEqual([]);
    expect(organizing.filter((prompt) => prompt.includes('gets new options'))).toEqual([]);
    const off = stepsOf(done)
      .filter((step) => step.note === 'off')
      .map((step) => step.step);
    expect(off).toEqual(expect.arrayContaining(['verify', 'classify', 'update_notes']));
  });
});

describe('an import asking the AI to read whole pages (M39)', () => {
  it('is read by the same detection, the AI helping where it doubts', async () => {
    const { job, report } = await startPipeline({ aiMode: 'read' });
    await runImports(app());
    const done = await report();
    expect(done.errorCode).toBeNull();
    expect(done.questionsFound).toBe(3);
    const questions = await questionsOf(job.sourceId);
    expect(questions.map((q) => q.source_number)).toEqual([1, 2, 3]);
  });
});
