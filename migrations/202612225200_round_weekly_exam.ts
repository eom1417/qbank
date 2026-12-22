// RND-02 (DEC-67): a round's weekly exam, a third kind beside the weekly review and the monthly
// assessment. Its set is kept per week like the review's, and a member has one session of it a
// week. Additive only: the kind checks of the round's sets and sessions accept the new kind.
// Immutable once applied: add a new migration instead of editing this one.
import { sql, type Kysely } from 'kysely';

type Db = Kysely<unknown>;

const TABLES = ['study_round_set', 'study_round_session'] as const;

const kindCheck = (kinds: readonly string[]) =>
  sql`kind in (${sql.join(kinds.map((kind) => sql.lit(kind)))})`;

async function allowKinds(db: Db, kinds: readonly string[]) {
  for (const table of TABLES) {
    await db.schema.alterTable(table).dropConstraint(`${table}_kind_check`).execute();
    await db.schema
      .alterTable(table)
      .addCheckConstraint(`${table}_kind_check`, kindCheck(kinds))
      .execute();
  }
}

export async function up(db: Db): Promise<void> {
  await allowKinds(db, ['weekly', 'monthly', 'weekly_exam']);
}

export async function down(db: Db): Promise<void> {
  await sql`delete from study_round_session where kind = 'weekly_exam'`.execute(db);
  await sql`delete from study_round_set where kind = 'weekly_exam'`.execute(db);
  await allowKinds(db, ['weekly', 'monthly']);
}
