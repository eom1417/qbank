// M51 (DEC-53 amended): each member's own choices in a round. `share_flags` lets the questions
// they flagged in their own sessions enter the round's weekly review (never who flagged them);
// `compare` is their consent to compare results with the members who also consent.
// Additive only. Immutable once applied: add a new migration instead of editing this one.
import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable('study_round_member')
    .addColumn('round_id', 'uuid', (c) =>
      c.notNull().references('study_round.id').onDelete('cascade'),
    )
    .addColumn('account_id', 'uuid', (c) =>
      c.notNull().references('account.id').onDelete('cascade'),
    )
    .addColumn('share_flags', 'boolean', (c) => c.notNull().defaultTo(false))
    .addColumn('compare', 'boolean', (c) => c.notNull().defaultTo(false))
    .addColumn('updated_at', 'timestamptz', (c) => c.notNull().defaultTo(sql`now()`))
    .addPrimaryKeyConstraint('study_round_member_pk', ['round_id', 'account_id'])
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable('study_round_member').ifExists().execute();
}
