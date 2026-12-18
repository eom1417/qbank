import { sql } from 'kysely';
import type { Db } from '../../../platform/db/index.js';
import type { TagKind } from '../../../../contracts/library.js';

// M51: the classification structure on the account's tags: level, parents (many-to-many) and
// other names, stored per tag. Only structure: the names are the owner's or their AI's.

/** Runs `work` in one transaction: the caller's own when it already holds one (a fenced worker). */
const atomically = <T>(db: Db, work: (trx: Db) => Promise<T>) =>
  db.isTransaction ? work(db) : db.transaction().execute(work);

/** Replaces the tag's parents; every id was checked to be the owner's, with no cycle. */
async function setParents(db: Db, ownerId: string, childId: string, parentIds: readonly string[]) {
  await db.deleteFrom('tag_link').where('child_id', '=', childId).execute();
  if (parentIds.length === 0) return;
  await db
    .insertInto('tag_link')
    .values(
      parentIds.map((parentId) => ({ owner_id: ownerId, child_id: childId, parent_id: parentId })),
    )
    .onConflict((c) => c.doNothing())
    .execute();
}

/** Replaces the tag's other names; one another tag already holds is refused by the index. */
async function setAliases(db: Db, ownerId: string, tagId: string, aliases: readonly string[]) {
  await db.deleteFrom('tag_alias').where('tag_id', '=', tagId).execute();
  const unique = aliases.filter(
    (alias, at) => aliases.findIndex((a) => a.toLowerCase() === alias.toLowerCase()) === at,
  );
  if (unique.length === 0) return;
  await db
    .insertInto('tag_alias')
    .values(unique.map((alias) => ({ owner_id: ownerId, alias, tag_id: tagId })))
    .execute();
}

export interface TagChanges {
  name?: string | undefined;
  kind?: TagKind | null | undefined;
  parentIds?: readonly string[] | undefined;
  aliases?: readonly string[] | undefined;
}

/** Applies the changes sent, together; false when the tag is not the owner's. */
export async function updateTag(db: Db, ownerId: string, id: string, changes: TagChanges) {
  return atomically(db, async (trx) => {
    const values = {
      ...(changes.name !== undefined ? { name: changes.name } : {}),
      ...(changes.kind !== undefined ? { kind: changes.kind } : {}),
    };
    const found = await trx
      .updateTable('tag')
      .set(Object.keys(values).length > 0 ? values : { id })
      .where('id', '=', id)
      .where('owner_id', '=', ownerId)
      .executeTakeFirst();
    if (Number(found.numUpdatedRows) === 0) return false;
    if (changes.parentIds) await setParents(trx, ownerId, id, changes.parentIds);
    if (changes.aliases) await setAliases(trx, ownerId, id, changes.aliases);
    return true;
  });
}

/** Moves question links, parents and children of `fromId` onto `intoId` (each kept once). */
async function moveLinks(trx: Db, ownerId: string, fromId: string, intoId: string) {
  await sql`insert into question_tag (owner_id, tag_id, question_id, origin)
    select owner_id, ${intoId}, question_id, origin from question_tag where tag_id = ${fromId}
    on conflict do nothing`.execute(trx);
  await sql`insert into tag_link (owner_id, child_id, parent_id)
    select owner_id, ${intoId}, parent_id from tag_link
    where child_id = ${fromId} and parent_id <> ${intoId} on conflict do nothing`.execute(trx);
  await sql`insert into tag_link (owner_id, child_id, parent_id)
    select owner_id, child_id, ${intoId} from tag_link
    where parent_id = ${fromId} and child_id <> ${intoId} on conflict do nothing`.execute(trx);
  await sql`update tag_alias set tag_id = ${intoId} where tag_id = ${fromId}
    and owner_id = ${ownerId}`.execute(trx);
}

/**
 * Merges one of the owner's classifications into another: every question keeps its link, the
 * merged name becomes another name of the kept one, and the owner's saved session scopes name
 * the kept one instead, so none of them silently loses its questions.
 */
export async function mergeTags(db: Db, ownerId: string, fromId: string, intoId: string) {
  return atomically(db, async (trx) => {
    const from = await trx
      .selectFrom('tag')
      .select('name')
      .where('id', '=', fromId)
      .where('owner_id', '=', ownerId)
      .executeTakeFirst();
    if (!from) return false;
    await moveLinks(trx, ownerId, fromId, intoId);
    await sql`update study_session set scope = replace(scope::text, ${fromId}, ${intoId})::jsonb
      where owner_id = ${ownerId} and scope::text like ${`%${fromId}%`}`.execute(trx);
    await trx.deleteFrom('tag').where('id', '=', fromId).execute();
    await sql`insert into tag_alias (owner_id, alias, tag_id) values (${ownerId}, ${from.name}, ${intoId})
      on conflict do nothing`.execute(trx);
    return true;
  });
}

/** The listed questions that are the owner's (a foreign id is skipped, never touched). */
const ownedQuestions = (db: Db, ownerId: string, ids: readonly string[]) =>
  ids.length === 0
    ? Promise.resolve([])
    : db
        .selectFrom('question')
        .select('id')
        .where('owner_id', '=', ownerId)
        .where('id', 'in', [...ids])
        .execute()
        .then((rows) => rows.map((row) => row.id));

/** Puts the tag on the owner's listed questions by hand, and takes it off others. */
export async function assignTag(
  db: Db,
  ownerId: string,
  tagId: string,
  change: { add: readonly string[]; remove: readonly string[] },
) {
  const add = await ownedQuestions(db, ownerId, change.add);
  if (add.length > 0)
    await db
      .insertInto('question_tag')
      .values(
        add.map((id) => ({
          owner_id: ownerId,
          tag_id: tagId,
          question_id: id,
          origin: 'manual' as const,
        })),
      )
      .onConflict((c) => c.columns(['question_id', 'tag_id']).doUpdateSet({ origin: 'manual' }))
      .execute();
  const removed =
    change.remove.length === 0
      ? 0
      : Number(
          (
            await db
              .deleteFrom('question_tag')
              .where('owner_id', '=', ownerId)
              .where('tag_id', '=', tagId)
              .where('question_id', 'in', [...change.remove])
              .executeTakeFirst()
          ).numDeletedRows,
        );
  return { added: add.length, removed };
}
