// WP13-T05 (STU-05): the options a learner struck out on one session item, by letter. They are
// the learner's working notes on that item only; the question's options never change.
// Additive only: every existing item starts with none. Immutable once applied.
import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable('study_item')
    .addColumn('eliminated', sql`text[]`, (c) => c.notNull().defaultTo(sql`'{}'`))
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable('study_item').dropColumn('eliminated').execute();
}
