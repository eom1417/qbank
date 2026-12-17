import { describe, expect, it } from 'vitest';
import { ownerWithBank } from '../support/client.js';
import { runImports, uploadFile, useImportSuite } from '../support/imports.js';

// A1 (DEC-33): the answer the user accepted survives a later import of the same question, and
// does not pass to a question that reads differently.
const { app, fixtures } = useImportSuite();

interface Options {
  letter: string;
  label: string;
  text: string;
}

const rowOf = (id: string) =>
  app.db().selectFrom('question').selectAll().where('id', '=', id).executeTakeFirstOrThrow();

/** The fixture's question with no answer, its AI suggestion accepted by the user. */
async function accepted(suggest = 'A') {
  const { owner, bankId } = await ownerWithBank(app());
  const job = (await uploadFile(app(), owner.cookie(), bankId, fixtures().keys)).json();
  await runImports(app());
  const found = await app
    .db()
    .selectFrom('question')
    .select('id')
    .where('source_id', '=', job.sourceId)
    .where('source_number', '=', 3)
    .executeTakeFirstOrThrow();
  await app
    .db()
    .updateTable('question')
    .set({
      answer_letters: [suggest],
      answer_letter: suggest,
      answer_provenance: 'ai_suggested',
      answer_evidence: 'ai_consensus',
      review_reasons: ['ai_suggested'],
    })
    .where('id', '=', found.id)
    .execute();
  const reply = await owner.post(`/api/questions/${found.id}/accept-ai-answer`, {});
  expect(reply.statusCode).toBe(200);
  const again = async () => {
    await owner.post(`/api/imports/${job.id}/retry`, {});
    await runImports(app());
    return rowOf(found.id);
  };
  return { owner, id: found.id, again, row: await rowOf(found.id) };
}

/** Makes the saved question and its first reading say something else than the file does. */
async function readEarlierAs(id: string, change: { stem?: string; options?: Options[] }) {
  const row = await rowOf(id);
  const next = { stem: row.stem, options: row.options as Options[], ...change };
  const options = JSON.stringify(next.options);
  await app
    .db()
    .updateTable('question')
    .set({ stem: next.stem, options })
    .where('id', '=', id)
    .execute();
  const first = await app
    .db()
    .selectFrom('question_version')
    .select('snapshot')
    .where('question_id', '=', id)
    .where('version', '=', 1)
    .executeTakeFirstOrThrow();
  await app
    .db()
    .updateTable('question_version')
    .set({ snapshot: JSON.stringify({ ...(first.snapshot as object), ...next }) })
    .where('question_id', '=', id)
    .where('version', '=', 1)
    .execute();
}

describe('an accepted answer and a later import', () => {
  it('is still accepted when the file reads the same and no AI repeats it', async () => {
    const { again, row } = await accepted();
    const after = await again();
    expect(after).toMatchObject({
      stem: row.stem,
      answer_letters: ['A'],
      answer_provenance: 'ai_suggested',
      status: 'eligible',
      review_reasons: [],
    });
    expect(after.ai_answer_accepted_at).toEqual(row.ai_answer_accepted_at);
  });

  it('follows the accepted words, not the letter, when the options were in another order', async () => {
    const { again, id, row } = await accepted();
    const [first, second, ...rest] = row.options as Options[];
    if (!first || !second) throw new Error('the fixture question has options');
    const swapped = [{ ...first, text: second.text }, { ...second, text: first.text }, ...rest];
    await readEarlierAs(id, { options: swapped });
    const after = await again();
    expect(after).toMatchObject({ answer_letters: ['B'], status: 'eligible' });
    expect(after.ai_answer_accepted_at).not.toBeNull();
    expect((after.options as Options[])[1]?.text).toBe(second.text);
  });
});

describe('an accepted answer and a question that changed', () => {
  it('is not passed on, and the accepted version stays in the history', async () => {
    const { owner, again, id } = await accepted();
    await readEarlierAs(id, { stem: 'Another question the file used to print here?' });
    await app
      .db()
      .updateTable('question')
      .set({ chapter_id: null, classification: 'manual' })
      .where('id', '=', id)
      .execute();
    const after = await again();
    expect(after).toMatchObject({
      answer_letters: [],
      ai_answer_accepted_at: null,
      status: 'needs_review',
      classification: 'manual',
    });
    expect(after.review_reasons).toEqual(expect.arrayContaining(['no_answer', 'reimport_differs']));
    const later = await again();
    expect([later.status, later.review_reasons.includes('reimport_differs')]).toEqual([
      'needs_review',
      true,
    ]);
    const { versions } = (await owner.get(`/api/questions/${id}/history`)).json();
    expect(versions.map((v: { origin: string }) => v.origin)).toContain('ai_accepted');
  });

  it('stays hidden when the user had hidden it', async () => {
    const { again, id } = await accepted();
    await app
      .db()
      .updateTable('question')
      .set({ status: 'excluded' })
      .where('id', '=', id)
      .execute();
    expect(await again()).toMatchObject({ status: 'excluded', answer_letters: ['A'] });
  });
});

describe('an earlier version brought back', () => {
  it('does not inherit the acceptance of another answer', async () => {
    const { owner, id } = await accepted();
    const reply = await owner.post(`/api/questions/${id}/restore-version`, { version: 1 });
    expect(reply.statusCode).toBe(200);
    expect(await rowOf(id)).toMatchObject({
      answer_letters: [],
      ai_answer_accepted_at: null,
      status: 'needs_review',
    });
  });
});
