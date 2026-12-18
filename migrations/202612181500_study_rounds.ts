// M45–M46 (DEC-53): an owner's study round over chosen banks, for the owner and the people they
// invited. Each week the round has one fixed review set, each month one fixed assessment set,
// drawn once and kept, so every member answers the same questions in a session of their own.
// A member has at most one session per round, kind and period. Additive only. Immutable once
// applied: add a new migration instead of editing this one.
import { sql, type Kysely } from 'kysely';

async function createRounds(db: Kysely<unknown>) {
  await db.schema
    .createTable('study_round')
    .addColumn('id', 'uuid', (c) => c.primaryKey())
    .addColumn('owner_id', 'uuid', (c) => c.notNull().references('account.id').onDelete('cascade'))
    .addColumn('name', 'text', (c) => c.notNull().check(sql`char_length(name) between 1 and 80`))
    .addColumn('bank_ids', sql`uuid[]`, (c) => c.notNull().check(sql`cardinality(bank_ids) > 0`))
    .addColumn('weekly_size', 'integer', (c) =>
      c.notNull().check(sql`weekly_size between 1 and 100`),
    )
    .addColumn('monthly_size', 'integer', (c) =>
      c.notNull().check(sql`monthly_size between 1 and 200`),
    )
    .addColumn('monthly_minutes', 'integer', (c) =>
      c.notNull().check(sql`monthly_minutes between 1 and 360`),
    )
    .addColumn('created_at', 'timestamptz', (c) => c.notNull())
    .addColumn('archived_at', 'timestamptz')
    .execute();
  await db.schema
    .createIndex('study_round_owner_idx')
    .on('study_round')
    .column('owner_id')
    .execute();
}

async function createSets(db: Kysely<unknown>) {
  await db.schema
    .createTable('study_round_set')
    .addColumn('round_id', 'uuid', (c) =>
      c.notNull().references('study_round.id').onDelete('cascade'),
    )
    .addColumn('kind', 'text', (c) => c.notNull().check(sql`kind in ('weekly', 'monthly')`))
    .addColumn('period', 'text', (c) => c.notNull())
    .addColumn('question_ids', sql`uuid[]`, (c) => c.notNull())
    .addColumn('created_at', 'timestamptz', (c) => c.notNull())
    .addPrimaryKeyConstraint('study_round_set_pk', ['round_id', 'kind', 'period'])
    .execute();
}

async function createRoundSessions(db: Kysely<unknown>) {
  await db.schema
    .createTable('study_round_session')
    .addColumn('round_id', 'uuid', (c) =>
      c.notNull().references('study_round.id').onDelete('cascade'),
    )
    .addColumn('kind', 'text', (c) => c.notNull().check(sql`kind in ('weekly', 'monthly')`))
    .addColumn('period', 'text', (c) => c.notNull())
    .addColumn('account_id', 'uuid', (c) =>
      c.notNull().references('account.id').onDelete('cascade'),
    )
    .addColumn('session_id', 'uuid', (c) =>
      c.notNull().unique().references('study_session.id').onDelete('cascade'),
    )
    .addPrimaryKeyConstraint('study_round_session_pk', ['round_id', 'kind', 'period', 'account_id'])
    .execute();
}

export async function up(db: Kysely<unknown>): Promise<void> {
  await createRounds(db);
  await createSets(db);
  await createRoundSessions(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable('study_round_session').ifExists().execute();
  await db.schema.dropTable('study_round_set').ifExists().execute();
  await db.schema.dropTable('study_round').ifExists().execute();
}
