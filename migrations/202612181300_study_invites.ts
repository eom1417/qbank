// M43 (DEC-51): an owner invites one registered person to study chosen banks, read only. The
// invitation names an e-mail; it binds to the account that accepts it while signed in with that
// e-mail. A session keeps whose library it studied, so its pictures stay readable to the learner.
// Additive only. Immutable once applied: add a new migration instead of editing this one.
import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable('study_invite')
    .addColumn('id', 'uuid', (c) => c.primaryKey())
    .addColumn('owner_id', 'uuid', (c) => c.notNull().references('account.id').onDelete('cascade'))
    .addColumn('email', 'text', (c) => c.notNull().check(sql`email = lower(email)`))
    .addColumn('invitee_id', 'uuid', (c) => c.references('account.id').onDelete('cascade'))
    .addColumn('bank_ids', sql`uuid[]`, (c) => c.notNull().check(sql`cardinality(bank_ids) > 0`))
    .addColumn('created_at', 'timestamptz', (c) => c.notNull())
    .addColumn('expires_at', 'timestamptz', (c) => c.notNull())
    .addColumn('accepted_at', 'timestamptz')
    .addColumn('declined_at', 'timestamptz')
    .addColumn('revoked_at', 'timestamptz')
    .execute();
  await db.schema
    .createIndex('study_invite_owner_idx')
    .on('study_invite')
    .column('owner_id')
    .execute();
  await db.schema
    .createIndex('study_invite_email_idx')
    .on('study_invite')
    .column('email')
    .execute();
  await db.schema
    .createIndex('study_invite_invitee_idx')
    .on('study_invite')
    .column('invitee_id')
    .execute();
  await db.schema
    .alterTable('study_session')
    .addColumn('library_owner_id', 'uuid', (c) => c.references('account.id').onDelete('set null'))
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`alter table study_session drop column if exists library_owner_id`.execute(db);
  await db.schema.dropTable('study_invite').ifExists().execute();
}
