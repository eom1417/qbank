import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ownerWithBank, type createClient } from '../support/client.js';
import { runImports, uploadFile, useImportSuite } from '../support/imports.js';
import { ORIGIN } from '../support/test-app.js';

// M50: "Read the book again" reads the original PDF again with the free reading (no AI). With the
// original erased, only the same PDF (same fingerprint) is taken back. Old broken readings are
// replaced by the book's text; what the owner edited, approved, marked or studied stays.

const { app, fixtures } = useImportSuite();
type Browser = ReturnType<typeof createClient>;

const db = () => app.db();
const rows = (sourceId: string) =>
  db()
    .selectFrom('question')
    .selectAll()
    .where('source_id', '=', sourceId)
    .orderBy('source_seq')
    .execute();

/** The reread request: no body while the original is kept, else the chosen PDF alone. */
function reread(owner: Browser, sourceId: string, file?: string) {
  const url = `/api/sources/${sourceId}/reread`;
  const headers = { origin: ORIGIN, cookie: owner.cookie() };
  if (!file) return app().inject({ method: 'POST', url, headers });
  const boundary = '----qbankreread';
  const head = `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${basename(file)}"\r\nContent-Type: application/pdf\r\n\r\n`;
  const end = Buffer.from(`\r\n--${boundary}--\r\n`);
  const payload = Buffer.concat([Buffer.from(head), readFileSync(file), end]);
  const type = { 'content-type': `multipart/form-data; boundary=${boundary}` };
  return app().inject({ method: 'POST', url, headers: { ...headers, ...type }, payload });
}

/** A stale fragment of an older reading: a copy of `from` under a number this book never prints. */
async function staleFragment(from: string, number: number, held = true) {
  const row = await db()
    .selectFrom('question')
    .selectAll()
    .where('id', '=', from)
    .executeTakeFirstOrThrow();
  const id = crypto.randomUUID();
  await db()
    .insertInto('question')
    .values({
      ...row,
      id,
      source_number: number,
      options: JSON.stringify(row.options),
      ...(held ? FRAGMENT : {}),
      study_note: null,
      reimport_text: null,
    })
    .execute();
  return id;
}

const FRAGMENT = {
  kind: 'essay' as const,
  stem: 'fragment',
  options: '[]',
  answer_letter: null,
  answer_letters: [],
  answer_provenance: 'missing' as const,
  status: 'needs_review' as const,
};

async function importedWithoutOriginal() {
  const { owner, bankId } = await ownerWithBank(app());
  const started = (await uploadFile(app(), owner.cookie(), bankId, fixtures().keys)).json();
  await runImports(app());
  await owner.delete(`/api/sources/${started.sourceId}/original`);
  return { owner, sourceId: started.sourceId as string };
}

describe('read the book again (M50)', { timeout: 30_000 }, () => {
  it('needs the same PDF once the original is gone, and refuses any other', async () => {
    const { owner, sourceId } = await importedWithoutOriginal();
    expect((await reread(owner, sourceId)).json().error.code).toBe('original_deleted');
    const other = await reread(owner, sourceId, fixtures().english);
    expect([other.statusCode, other.json().error.code]).toEqual([409, 'different_file']);
    const source = await db()
      .selectFrom('source')
      .selectAll()
      .where('id', '=', sourceId)
      .executeTakeFirstOrThrow();
    expect(source.blob_key).toBeNull();
    const stranger = await ownerWithBank(app());
    expect((await reread(stranger.owner, sourceId, fixtures().keys)).statusCode).toBe(404);
  });
});

describe(
  'read the book again keeps what it does not find again (M50, DEC-54)',
  { timeout: 30_000 },
  () => {
    it('replaces a broken reading with the book, keeps the owner work, sets aside held fragments', async () => {
      const { owner, sourceId } = await importedWithoutOriginal();
      const [first, , , , fifth] = await rows(sourceId);
      if (!first || !fifth) throw new Error('the fixture has five questions');
      const bookStem = fifth.stem;
      const edited = { stem: 'Owner text', owner_edited_at: new Date() };
      await db().updateTable('question').set(edited).where('id', '=', first.id).execute();
      const broken = { stem: 'AI rewrote this', ai_changes: ['polished'], kind: 'essay' as const };
      await db().updateTable('question').set(broken).where('id', '=', fifth.id).execute();
      const untouched = await staleFragment(fifth.id, 98);
      const marked = await staleFragment(fifth.id, 99);
      const valid = await staleFragment(fifth.id, 97, false);
      const mark = { flagged: true, favorite: false, updated_at: new Date() };
      await db()
        .insertInto('question_mark')
        .values({ owner_id: fifth.owner_id, question_id: marked, ...mark })
        .execute();

      const started = await reread(owner, sourceId, fixtures().keys);
      expect(started.statusCode).toBe(201);
      await runImports(app());
      const report = (await owner.get(`/api/imports/${started.json().id}`)).json();
      // The edited question waits beside the book's reading for the owner to compare (FR-10-006).
      expect(report.outcome).toMatchObject({ operation: 'reread', questions: 9, setAside: 1 });
      expect(report.outcome.notFoundAgain).toBe(1);

      const after = new Map((await rows(sourceId)).map((row) => [row.id, row]));
      expect(after.get(fifth.id)).toMatchObject({ stem: bookStem, ai_changes: [], kind: 'mcq' });
      expect(after.get(fifth.id)?.status).toBe('eligible');
      expect(after.get(first.id)?.stem).toBe('Owner text');
      expect(after.get(first.id)?.review_reasons).toContain('reimport_differs');
      expect(after.get(untouched)).toMatchObject({
        status: 'archived',
        review_reasons: ['not_in_reread'],
      });
      expect(after.get(marked)?.status).toBe('needs_review');
      // A ready question the new reading missed stays ready: not found again is no defect.
      expect(after.get(valid)).toMatchObject({
        status: 'eligible',
        review_reasons: ['not_found_again'],
      });
      expect(after.size).toBe(10);
    });
  },
);

describe('what a reread is', { timeout: 30_000 }, () => {
  it('a fresh import is no reread, and a reread retried stays without AI', async () => {
    const { owner, bankId } = await ownerWithBank(app());
    const started = (await uploadFile(app(), owner.cookie(), bankId, fixtures().keys)).json();
    await runImports(app());
    const report = (await owner.get(`/api/imports/${started.id}`)).json();
    expect(report.outcome.operation).toBe('import');
    const again = (await reread(owner, started.sourceId)).json();
    await db()
      .updateTable('import_job')
      .set({ stage: 'failed' })
      .where('id', '=', again.id)
      .execute();
    const retried = await owner.post(`/api/imports/${again.id}/retry`, {
      aiProviderId: crypto.randomUUID(),
    });
    expect(retried.statusCode).toBeLessThan(500);
    const job = await db()
      .selectFrom('import_job')
      .selectAll()
      .where('id', '=', again.id)
      .executeTakeFirstOrThrow();
    expect([job.reread, job.ai_provider_id]).toEqual([true, null]);
  });
});
