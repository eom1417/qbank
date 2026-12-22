import { promises as fs } from 'node:fs';
import path from 'node:path';
import { FileMigrationProvider, Migrator } from 'kysely/migration';
import { describe, expect, it } from 'vitest';
import { useAiSuite } from '../support/ai-suite.js';
import { mcq } from '../support/study-library.js';

// D8: the exam year column is additive and reversible. Applying it takes a question's exam year
// only from the import's own single `year:YYYY` label (Q67); several years, a manual tag or
// none leave it unknown. Nothing is invented.
const suite = useAiSuite();
const db = () => suite.app.db();
const BEFORE = '202612225000_study_invite_years';

const provider = new FileMigrationProvider({
  fs,
  path,
  migrationFolder: path.resolve('migrations'),
});
/** Migrates down to `name`, or up to the latest when none is named. */
const migrate = (name?: string) => {
  const migrator = new Migrator({ db: db(), provider });
  return name ? migrator.migrateTo(name) : migrator.migrateToLatest();
};

/** Puts tags by these names on a question, created for its owner, with this origin. */
async function label(id: string, names: string[], origin: 'import' | 'manual') {
  const row = await db()
    .selectFrom('question')
    .select('owner_id')
    .where('id', '=', id)
    .executeTakeFirstOrThrow();
  for (const name of names) {
    const tagId = crypto.randomUUID();
    await db()
      .insertInto('tag')
      .values({ id: tagId, owner_id: row.owner_id, name, created_at: new Date() })
      .execute();
    await db()
      .insertInto('question_tag')
      .values({ question_id: id, tag_id: tagId, owner_id: row.owner_id, origin })
      .execute();
  }
}

describe('the exam year migration (D8)', () => {
  it('backfills only a single imported year label, and rolls back and applies again', async () => {
    const { ids } = await suite.bankOf([mcq('One?'), mcq('Two?'), mcq('Manual?'), mcq('None?')]);
    const [one = '', two = '', manual = '', none = ''] = ids;
    const down = await migrate(BEFORE);
    expect(down.error).toBeUndefined();
    await label(one, ['year:2018', 'exam:Part I'], 'import');
    await label(two, ['year:2017', 'year:2022'], 'import');
    await label(manual, ['year:2015'], 'manual');
    const up = await migrate();
    expect(up.error).toBeUndefined();
    const rows = await db()
      .selectFrom('question')
      .select(['id', 'exam_year'])
      .where('id', 'in', ids)
      .execute();
    const year = new Map(rows.map((row) => [row.id, row.exam_year]));
    expect([year.get(one), year.get(two), year.get(manual), year.get(none)]).toEqual([
      2018,
      null,
      null,
      null,
    ]);
  });
});
