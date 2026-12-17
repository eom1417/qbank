import { describe, expect, it } from 'vitest';
import { NO_ENHANCEMENTS } from '../../src/contracts/ai-capabilities.js';
import { FAKE_INSTANCES } from '../support/fake-ai-host.js';
import { runImports } from '../support/imports.js';
import { usePipelineWorld } from '../support/pipeline-import.js';

// A2: a chosen AI with every feature off sends the provider nothing on an import, its retry or a
// re-check; a job saved before the features were separate gains none on a retry.

const { fake, app, db, startImport } = usePipelineWorld();
const OFF = JSON.stringify(NO_ENHANCEMENTS);
/** The lesson prompts (reading marks, roles, pictures, structure) among the asks since `from`. */
const lessonPrompts = (from: number) =>
  fake()
    .asks.slice(from)
    .map((ask) => ask.body.prompt ?? '')
    .filter((prompt) => !prompt.startsWith('You are a careful examiner'));

async function importedWithAiOff() {
  const { owner, started } = await startImport({ aiEnhance: OFF });
  const job = started.json() as { id: string; sourceId: string };
  await runImports(app());
  return { owner, job };
}

describe('AI chosen, every feature off (A2)', () => {
  it('sends nothing on the import, its retry or a re-check of its questions', async () => {
    const before = fake().asks.length;
    const { owner, job } = await importedWithAiOff();
    expect((await owner.post(`/api/imports/${job.id}/retry`, {})).statusCode).toBe(200);
    await runImports(app());
    const recheck = await owner.post(`/api/sources/${job.sourceId}/recheck`, {
      aiProviderId: FAKE_INSTANCES.lesson,
      enhance: NO_ENHANCEMENTS,
    });
    expect(recheck.statusCode).toBe(200);
    await runImports(app());
    expect(fake().asks.slice(before)).toEqual([]);
  });

  it('gives a job saved before A2 no feature it did not name on a retry', async () => {
    const { owner, job } = await importedWithAiOff();
    // An import saved before the features were separate: answers checked, nothing else named.
    const legacy = { polishText: false, completeOptions: 0, verifyAnswers: true };
    await db()
      .updateTable('import_job')
      .set({ ai_enhance: JSON.stringify(legacy) })
      .where('id', '=', job.id)
      .execute();
    const before = fake().asks.length;
    expect((await owner.post(`/api/imports/${job.id}/retry`, {})).statusCode).toBe(200);
    await runImports(app());
    expect(lessonPrompts(before)).toEqual([]);
  });
});
