// A2 (A1 follow-up): each kept picture's content fingerprint, so an approved answer does not pass
// to a re-imported question whose picture or table changed. Null for pictures kept before it.
// Additive only. Immutable once applied: add a new migration instead of editing this one.
import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`alter table media add column sha256 text`.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`alter table media drop column if exists sha256`.execute(db);
}
