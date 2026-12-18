import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { lettered as options, useAiSuite, SETTLE_ANSWERS } from '../support/ai-suite.js';

// A2: the solvers check a question with what a student sees before the reveal: its shared case
// and its picture. A question whose picture cannot be shown in full is never judged from its
// words alone. The fake models pick the longest option.
const { app, rowOf, bankOf, recheckNow, fakeHost } = useAiSuite();
const PNG = Buffer.from('a stand-in for a picture of the question');
const SOLVER = 'You are a careful examiner';

const solverAsks = (from: number) =>
  fakeHost()
    .asks.slice(from)
    .filter((ask) => ask.body.prompt?.startsWith(SOLVER));

/** One question waiting for its answer to be checked. */
const waiting = (stem: string) => ({
  stem,
  options: options('The right answer', 'No'),
  answers: [],
  provenance: 'missing' as const,
  status: 'needs_review' as const,
  reasons: ['no_answer'],
});

/** Gives the question a case shared with the source. */
async function withCase(questionId: string, text: string) {
  const { owner_id, source_id } = await rowOf(questionId);
  const id = randomUUID();
  const db = app.db();
  await db
    .insertInto('question_case')
    .values({ id, owner_id, source_id, text, created_at: new Date() })
    .execute();
  await db.updateTable('question').set({ case_id: id }).where('id', '=', questionId).execute();
}

/** Gives the question a picture shown before the reveal; its file is kept unless `gone`. */
async function withPicture(questionId: string, position: number, gone = false) {
  const { owner_id, source_id } = await rowOf(questionId);
  const blobKey = randomUUID().replaceAll('-', '');
  if (!gone) {
    const dir = join(`.data/test-app/${process.pid}/blobs`, blobKey.slice(0, 2));
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, blobKey), PNG);
  }
  await app
    .db()
    .insertInto('media')
    .values({
      ...{ id: randomUUID(), owner_id, source_id, question_id: questionId, position, page: 1 },
      ...{ box: JSON.stringify({ x0: 0, y0: 0, x1: 1, y1: 1 }), kind: 'figure', modality: null },
      ...{ link: 'certain', blob_key: blobKey, width: 10, height: 10 },
      ...{ quality: JSON.stringify({}), low_quality: false, created_at: new Date() },
      placement: 'question',
    })
    .execute();
}

describe('a question checked with its case and picture (A2)', () => {
  it('shows the solvers the case before the question, and its picture alone with it', async () => {
    const { owner, ids, sourceId } = await bankOf([waiting('Which drug?'), waiting('This?')]);
    await withCase(ids[0] ?? '', 'A 54-year-old man with chest pain.');
    await withPicture(ids[1] ?? '', 0);
    const asked = fakeHost().asks.length;
    await recheckNow(owner, sourceId, SETTLE_ANSWERS);
    const asks = solverAsks(asked);
    const withCaseText = asks.filter((ask) => ask.body.prompt?.includes('Case: A 54-year-old'));
    expect(withCaseText).toHaveLength(2);
    const pictured = asks.filter((ask) => ask.body.imagePngBase64);
    expect(pictured.map((ask) => ask.body.imagePngBase64)).toEqual([
      PNG.toString('base64'),
      PNG.toString('base64'),
    ]);
    // The picture's request asks about its own question only.
    for (const ask of pictured) expect(ask.body.prompt).not.toContain('Which drug?');
    const rows = await Promise.all(ids.map(rowOf));
    expect(rows.map((row) => [row.answer_letter, row.answer_provenance])).toEqual([
      ['A', 'ai_suggested'],
      ['A', 'ai_suggested'],
    ]);
  });

  it('leaves unchecked a question whose picture is gone or not shown in full', async () => {
    const { owner, ids, sourceId } = await bankOf([waiting('Gone?'), waiting('Two pictures?')]);
    await withPicture(ids[0] ?? '', 0, true);
    await withPicture(ids[1] ?? '', 0);
    await withPicture(ids[1] ?? '', 1);
    const asked = fakeHost().asks.length;
    await recheckNow(owner, sourceId, SETTLE_ANSWERS);
    expect(solverAsks(asked)).toEqual([]);
    const rows = await Promise.all(ids.map(rowOf));
    expect(rows.map((row) => [row.answer_letter, row.status])).toEqual([
      [null, 'needs_review'],
      [null, 'needs_review'],
    ]);
  });
});
