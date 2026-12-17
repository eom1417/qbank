import { promises as fs } from 'node:fs';
import path from 'node:path';
import { FileMigrationProvider, Migrator } from 'kysely/migration';
import { describe, expect, it } from 'vitest';
import { up } from '../../migrations/202612181200_legacy_ai_answers.js';
import { useReviewSuite } from '../support/questions.js';
import { bankWith } from '../support/channels.js';

// DEC-50: a legacy AI-only answer is a suggestion again, never approved in bulk. The migration
// keeps every question's state as versions, runs only once per answer, and rolls back exactly,
// unless the user changed the question since.

const suite = useReviewSuite();
const db = () => suite.app.db();
const BEFORE = '202612181100_media_fingerprint';

const migrator = () =>
  new Migrator({
    db: db(),
    provider: new FileMigrationProvider({ fs, path, migrationFolder: path.resolve('migrations') }),
  });

type Legacy = 'ai_verified' | 'source';
const setAs = (id: string, provenance: Legacy, evidence: string | null, extra = {}) =>
  db()
    .updateTable('question')
    .set({ answer_provenance: provenance, answer_evidence: evidence, ...extra })
    .where('id', '=', id)
    .execute();

const stateOf = (ids: string[]) =>
  db()
    .selectFrom('question')
    .select(['id', 'answer_provenance', 'status', 'review_reasons', 'version'])
    .where('id', 'in', ids)
    .orderBy('source_seq')
    .execute();

const originsOf = async (id: string) =>
  (
    await db()
      .selectFrom('question_version')
      .select('origin')
      .where('question_id', '=', id)
      .orderBy('version')
      .execute()
  ).map((row) => row.origin);

/** Five questions on the schema before DEC-50: four legacy shapes and one sourced key. */
async function legacyBank() {
  expect((await migrator().migrateTo(BEFORE)).error).toBeUndefined();
  const { ids } = await bankWith(suite, 5);
  const [verified = '', aiMark = '', accepted = '', keyed = '', excluded = ''] = ids;
  await setAs(verified, 'ai_verified', 'ai_read');
  await setAs(aiMark, 'source', 'ai_mark');
  await setAs(accepted, 'ai_verified', null, { ai_answer_accepted_at: new Date() });
  await setAs(keyed, 'source', 'answer_key');
  await setAs(excluded, 'ai_verified', null, { status: 'excluded' });
  expect((await migrator().migrateToLatest()).error).toBeUndefined();
  return { ids, verified, aiMark, excluded };
}

describe('legacy AI-only answers become suggestions (DEC-50)', () => {
  it('reclassifies only unaccepted AI answers and keeps both states as versions', async () => {
    const { ids, verified } = await legacyBank();
    const rows = await stateOf(ids);
    const suggested = { answer_provenance: 'ai_suggested', review_reasons: ['ai_suggested'] };
    const shown = rows.map((row) => ({
      answer_provenance: row.answer_provenance,
      status: row.status,
      review_reasons: row.review_reasons,
    }));
    expect(shown).toEqual([
      { ...suggested, status: 'needs_review' },
      { ...suggested, status: 'needs_review' },
      { answer_provenance: 'ai_verified', status: 'eligible', review_reasons: [] },
      { answer_provenance: 'source', status: 'eligible', review_reasons: [] },
      { ...suggested, status: 'excluded' },
    ]);
    expect(await originsOf(verified)).toEqual(['import', 'legacy_before', 'legacy_reclassify']);
    const kept = await db()
      .selectFrom('question_version')
      .select('snapshot')
      .where('question_id', '=', verified)
      .where('origin', '=', 'legacy_before')
      .executeTakeFirstOrThrow();
    expect(kept.snapshot).toMatchObject({ answer_provenance: 'ai_verified', status: 'eligible' });
  });

  it('changes nothing when it runs again', async () => {
    const { ids } = await legacyBank();
    const once = await stateOf(ids);
    const versions = await db().selectFrom('question_version').select('version').execute();
    await up(db() as never);
    expect(await stateOf(ids)).toEqual(once);
    expect(await db().selectFrom('question_version').select('version').execute()).toHaveLength(
      versions.length,
    );
  });
});

describe('rolling DEC-50 back', () => {
  it('restores each kept state, except a question the user changed since', async () => {
    const { verified, aiMark, excluded } = await legacyBank();
    await db()
      .updateTable('question')
      .set((eb) => ({ version: eb('version', '+', 1), status: 'needs_review' }))
      .where('id', '=', aiMark)
      .execute();
    expect((await migrator().migrateTo(BEFORE)).error).toBeUndefined();
    const rows = await stateOf([verified, aiMark, excluded]);
    expect(rows.map((row) => [row.answer_provenance, row.status, row.review_reasons])).toEqual([
      ['ai_verified', 'eligible', []],
      ['ai_suggested', 'needs_review', ['ai_suggested']],
      ['ai_verified', 'excluded', []],
    ]);
    expect(await originsOf(verified)).toContain('legacy_restore');
    expect((await migrator().migrateToLatest()).error).toBeUndefined();
  });
});
