// M51 (§26): a weekly goal's scope and schedule. The goal may count only chosen banks, name the
// days the learner means to study, one or two reminder times and their time zone. Each daily
// reminder is keyed by its local date and time (`reminded_slot`) so a reminder is sent once
// however many servers check. Additive only: every existing goal keeps its meaning (all banks,
// the weekly Thursday reminder). Immutable once applied: add a new migration instead.
import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable('weekly_goal')
    .addColumn('bank_ids', sql`uuid[]`, (c) => c.notNull().defaultTo(sql`'{}'`))
    .addColumn('days', sql`smallint[]`, (c) => c.notNull().defaultTo(sql`'{}'`))
    .addColumn('times', sql`text[]`, (c) => c.notNull().defaultTo(sql`'{}'`))
    .addColumn('time_zone', 'text', (c) => c.notNull().defaultTo('UTC'))
    .addColumn('reminded_slot', 'text')
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  for (const column of ['reminded_slot', 'time_zone', 'times', 'days', 'bank_ids'])
    await db.schema.alterTable('weekly_goal').dropColumn(column).execute();
}
