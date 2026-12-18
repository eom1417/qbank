// M50 (plan §10): system → main category → optional subtopic on the existing tags. A tag may
// record its kind, sit under other tags (a subtopic under several categories keeps one identity)
// and carry other names. Additive only: no existing row changes, so rollback loses only the
// grouping. A tag with nothing recorded is placed by its name in the controlled list when read
// (`contracts/medical-categories.ts`), so no existing row is rewritten here and the list has one
// home. Immutable once applied: add a new migration instead.
import type { Kysely } from 'kysely';
import { sql } from 'kysely';

type Db = Kysely<unknown>;

async function links(db: Db) {
  await db.schema
    .createTable('tag_link')
    .addColumn('owner_id', 'uuid', (c) => c.notNull().references('account.id').onDelete('cascade'))
    .addColumn('child_id', 'uuid', (c) => c.notNull().references('tag.id').onDelete('cascade'))
    .addColumn('parent_id', 'uuid', (c) => c.notNull().references('tag.id').onDelete('cascade'))
    .addPrimaryKeyConstraint('tag_link_pk', ['child_id', 'parent_id'])
    .addCheckConstraint('tag_link_not_self', sql`child_id <> parent_id`)
    .execute();
}

async function aliases(db: Db) {
  await db.schema
    .createTable('tag_alias')
    .addColumn('owner_id', 'uuid', (c) => c.notNull().references('account.id').onDelete('cascade'))
    .addColumn('alias', 'text', (c) => c.notNull())
    .addColumn('tag_id', 'uuid', (c) => c.notNull().references('tag.id').onDelete('cascade'))
    .execute();
  await sql`create unique index tag_alias_owner_key on tag_alias (owner_id, lower(alias))`.execute(
    db,
  );
}

export async function up(db: Db): Promise<void> {
  await db.schema
    .alterTable('tag')
    .addColumn('kind', 'text', (c) => c.check(sql`kind in ('system', 'category', 'subtopic')`))
    .execute();
  await links(db);
  await aliases(db);
}

export async function down(db: Db): Promise<void> {
  await db.schema.dropTable('tag_alias').execute();
  await db.schema.dropTable('tag_link').execute();
  await db.schema.alterTable('tag').dropColumn('kind').execute();
}
