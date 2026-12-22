// BE-23 (S-20, M43): an invitation may cover only some book editions of its banks, by year.
// Empty (every existing invitation) means every book of the banks, as before.
// Additive only. Immutable once applied: add a new migration instead of editing this one.
import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable('study_invite')
    .addColumn('years', sql`integer[]`, (c) => c.notNull().defaultTo(sql`'{}'::integer[]`))
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable('study_invite').dropColumn('years').execute();
}
