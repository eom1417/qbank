// M49 (DEC-51 amended): production signs in by e-mail and password, which never proves the
// e-mail is the person's. An invitation is therefore also bound to a one-time code the owner
// hands over; only its hash is kept. Invitations sent before this have no code and cannot be
// accepted any more (the owner sends a new one); accepted ones stand.
// Additive only. Immutable once applied: add a new migration instead of editing this one.
import type { Kysely } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable('study_invite').addColumn('code_hash', 'text').execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable('study_invite').dropColumn('code_hash').execute();
}
