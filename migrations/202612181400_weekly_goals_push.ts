// M44 (DEC-52): a weekly goal of answered questions per account, and the browsers that asked to
// be reminded by Web Push. A subscription is the browser's own endpoint and keys; nothing is
// sent to any paid service. Additive only. Immutable once applied: add a new migration instead.
import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable('weekly_goal')
    .addColumn('owner_id', 'uuid', (c) =>
      c.primaryKey().references('account.id').onDelete('cascade'),
    )
    .addColumn('questions', 'integer', (c) =>
      c.notNull().check(sql`questions >= 0 and questions <= 2000`),
    )
    .addColumn('updated_at', 'timestamptz', (c) => c.notNull())
    .addColumn('reminded_week', 'text')
    .execute();
  await db.schema
    .createTable('push_subscription')
    .addColumn('id', 'uuid', (c) => c.primaryKey())
    .addColumn('owner_id', 'uuid', (c) => c.notNull().references('account.id').onDelete('cascade'))
    .addColumn('endpoint', 'text', (c) => c.notNull().unique())
    .addColumn('p256dh', 'text', (c) => c.notNull())
    .addColumn('auth', 'text', (c) => c.notNull())
    .addColumn('created_at', 'timestamptz', (c) => c.notNull())
    .execute();
  await db.schema
    .createIndex('push_subscription_owner_idx')
    .on('push_subscription')
    .column('owner_id')
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable('push_subscription').ifExists().execute();
  await db.schema.dropTable('weekly_goal').ifExists().execute();
}
