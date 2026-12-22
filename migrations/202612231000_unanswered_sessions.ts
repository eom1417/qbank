// Sessions of the questions left unanswered in finished sessions join the kinds (FR-12-002).
// Immutable once applied: add a new migration instead of editing this one.
import { sql, type Kysely } from 'kysely';

const kinds = (added: string) =>
  sql.raw(`alter table study_session drop constraint study_session_kind_check,
    add constraint study_session_kind_check check (kind in
      ('random', 'new', 'wrong', 'due', 'flagged', 'retry', 'weak', 'smart_mix'${added}))`);

export async function up(db: Kysely<unknown>): Promise<void> {
  await kinds(`, 'unanswered'`).execute(db);
}

/** Such a session stays a session of its questions, of the kind that says nothing of them. */
export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`update study_session set kind = 'random' where kind = 'unanswered'`.execute(db);
  await kinds('').execute(db);
}
