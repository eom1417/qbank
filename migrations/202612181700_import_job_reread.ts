// M50: "Read the book again" reads a source's original PDF again with the free reading. Such a
// job marks itself, so only it may set aside the questions its reading no longer finds (never a
// retry or a first import). Additive only. Immutable once applied: add a new migration instead.
import type { Kysely } from 'kysely';
import { sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable('import_job')
    .addColumn('reread', 'boolean', (column) => column.notNull().defaultTo(sql`false`))
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable('import_job').dropColumn('reread').execute();
}
