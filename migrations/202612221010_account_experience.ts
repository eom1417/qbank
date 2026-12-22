// BE-15 and BE-2: which frontend an account sees during the move to the new experience
// ('auto' follows the server's switch) and its reading text size (step 1–7, 3 by default).
// Additive only: every existing account starts on 'auto' and step 3; nothing is rewritten.
// Immutable once applied: add a new migration instead of editing this one.
import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable('account')
    .addColumn('experience', 'text', (c) => c.notNull().defaultTo(sql`'auto'`))
    .addColumn('reading_step', 'integer', (c) => c.notNull().defaultTo(3))
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable('account')
    .dropColumn('experience')
    .dropColumn('reading_step')
    .execute();
}
