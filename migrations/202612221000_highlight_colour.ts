// BE-16 (OD-5): a learner's highlight keeps one of four colours. Every existing highlight was
// made before colours existed and is yellow, the default; no row is rewritten.
// Additive only. Immutable once applied: add a new migration instead of editing this one.
import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable('question_highlight')
    .addColumn('color', 'text', (c) => c.notNull().defaultTo(sql`'yellow'`))
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable('question_highlight').dropColumn('color').execute();
}
