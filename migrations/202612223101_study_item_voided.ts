// D4 (owner, 2026-12-19; CNT-01, DF-16, BE-5): an item of an unfinished session whose question
// was withdrawn is voided: kept and marked, never answerable again, out of the score. Finished
// sessions are never changed. Additive only, both columns empty on every existing item.
// Immutable once applied: add a new migration instead of editing this one.
import type { Kysely } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable('study_item')
    .addColumn('voided_at', 'timestamptz')
    .addColumn('voided_reason', 'text')
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable('study_item')
    .dropColumn('voided_at')
    .dropColumn('voided_reason')
    .execute();
}
