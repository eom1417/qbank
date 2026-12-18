import type { Db } from '../../../platform/db/index.js';

/**
 * The books of these banks one may study from (M42, M43): each question book with its year,
 * read from the library's owner, so an invited learner sees the same choices.
 */
export async function booksOf(db: Db, ownerId: string, bankIds: readonly string[]) {
  if (bankIds.length === 0) return [];
  const rows = await db
    .selectFrom('source')
    .select(['id', 'file_name', 'edition_year'])
    .where('owner_id', '=', ownerId)
    .where('bank_id', 'in', [...bankIds])
    .where('source_type', '!=', 'answer_key')
    .orderBy('file_name')
    .execute();
  return rows.map((row) => ({
    id: row.id,
    fileName: row.file_name,
    editionYear: row.edition_year,
  }));
}

/** The owner's names of these tags. */
export async function tagNamesOf(db: Db, ownerId: string, ids: readonly string[]) {
  if (ids.length === 0) return new Map<string, string>();
  const rows = await db
    .selectFrom('tag')
    .select(['id', 'name'])
    .where('owner_id', '=', ownerId)
    .where('id', 'in', [...ids])
    .execute();
  return new Map(rows.map((row) => [row.id, row.name]));
}
