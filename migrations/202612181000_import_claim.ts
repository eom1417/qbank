// A2: worker fencing. Each claim of an import job gets its own id; a worker writes only while
// the job still carries its claim, so a worker whose lease ran out never overwrites the next one.
// Additive only. Immutable once applied: add a new migration instead of editing this one.
import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`alter table import_job add column claim_id uuid`.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`alter table import_job drop column if exists claim_id`.execute(db);
}
