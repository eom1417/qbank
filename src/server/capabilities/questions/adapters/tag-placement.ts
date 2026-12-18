import type { Db } from '../../../platform/db/index.js';
import type { TagKind } from '../../../../contracts/library.js';
import { isMetadataTag } from '../../../../contracts/tag-metadata.js';

/** A tag as a study filter offers it (M51): its stored level and the tags it sits under. */
export interface PlacedTag {
  name: string;
  kind: TagKind | null;
  parentIds: string[];
}

/** The owner's exam, year and source tags: metadata, not classifications (M42). */
export async function metadataTagIds(db: Db, ownerId: string) {
  const tags = await db
    .selectFrom('tag')
    .select(['id', 'name'])
    .where('owner_id', '=', ownerId)
    .execute();
  return tags.filter((tag) => isMetadataTag(tag.name)).map((tag) => tag.id);
}

/**
 * The owner's tags with their stored level and parents (M51). Nothing is inferred from a name:
 * a tag with no level recorded stays ungrouped until the owner or their AI places it.
 */
export async function placedTags(db: Db, ownerId: string): Promise<Map<string, PlacedTag>> {
  const [tags, links] = await Promise.all([
    db.selectFrom('tag').select(['id', 'name', 'kind']).where('owner_id', '=', ownerId).execute(),
    db
      .selectFrom('tag_link')
      .select(['child_id', 'parent_id'])
      .where('owner_id', '=', ownerId)
      .execute(),
  ]);
  const parentsOf = (id: string) =>
    links.filter((link) => link.child_id === id).map((link) => link.parent_id);
  return new Map(
    tags.map((tag) => [tag.id, { name: tag.name, kind: tag.kind, parentIds: parentsOf(tag.id) }]),
  );
}

/** Whose names a classifier is shown (M51): a classification, its level and its parents' names. */
interface KnownClass {
  name: string;
  kind: TagKind | null;
  parents: string[];
}

/** Most classifications shown to a classifier at once. */
const MOST_KNOWN = 300;

/** The tags and their ancestors, by id. */
function withAncestors(ids: Iterable<string>, placed: Map<string, PlacedTag>) {
  const all = new Set(ids);
  const open = [...all];
  for (let id = open.pop(); id !== undefined; id = open.pop())
    for (const parent of placed.get(id)?.parentIds ?? [])
      if (!all.has(parent)) {
        all.add(parent);
        open.push(parent);
      }
  return all;
}

/**
 * The classifications this bank's questions already carry, with what they sit under (M51): a
 * new bank has none, so other libraries' names never flow into it. Exam, year and source aside.
 */
export async function bankClassification(db: Db, ownerId: string, bankId: string) {
  const used = await db
    .selectFrom('question_tag as t')
    .innerJoin('question as q', 'q.id', 't.question_id')
    .select('t.tag_id')
    .distinct()
    .where('q.owner_id', '=', ownerId)
    .where('q.bank_id', '=', bankId)
    .execute();
  const placed = await placedTags(db, ownerId);
  const ids = withAncestors(
    used.map((row) => row.tag_id),
    placed,
  );
  const known: KnownClass[] = [...ids].flatMap((id) => {
    const tag = placed.get(id);
    if (!tag || isMetadataTag(tag.name)) return [];
    const parents = tag.parentIds.flatMap((parent) => placed.get(parent)?.name ?? []);
    return [{ name: tag.name, kind: tag.kind, parents }];
  });
  return known.slice(0, MOST_KNOWN);
}
