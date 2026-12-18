import type { Db } from '../../../platform/db/index.js';
import { isMetadataTag } from '../../../../contracts/medical-systems.js';
import { placementOf, type TagKind } from '../../../../contracts/medical-categories.js';

/** A tag as a study filter offers it (M50): its kind and the tags it sits under. */
export interface PlacedTag {
  name: string;
  kind: TagKind | null;
  parentIds: string[];
}

/** The owner's exam, year and source tags: metadata, not medical labels (M42). */
export async function metadataTagIds(db: Db, ownerId: string) {
  const tags = await db
    .selectFrom('tag')
    .select(['id', 'name'])
    .where('owner_id', '=', ownerId)
    .execute();
  return tags.filter((tag) => isMetadataTag(tag.name)).map((tag) => tag.id);
}

type TagRow = { id: string; name: string; kind: TagKind | null };

/** A name by its listed form, so "Disorders of Sex Development" is found as DSD's parent too. */
const keyOf = (name: string) => (placementOf(name)?.name ?? name).toLowerCase();

/**
 * Where a tag sits: its recorded kind and links first; a tag with none recorded is placed by its
 * name in the controlled list (plan §10), under the owner's tags its listed parents name. A tag
 * the list does not name stays outside the hierarchy (an ungrouped topic).
 */
function placed(tag: TagRow, byName: Map<string, string>, links: readonly string[]): PlacedTag {
  const listed = placementOf(tag.name);
  const named = (listed?.parents ?? []).flatMap((parent) => {
    const id = byName.get(parent.toLowerCase());
    return id ? [id] : [];
  });
  const parentIds = links.length > 0 ? [...links] : named;
  return { name: tag.name, kind: tag.kind ?? listed?.kind ?? null, parentIds };
}

/** The owner's tags with their kind and parents (M50), for the study filter. */
export async function placedTags(db: Db, ownerId: string): Promise<Map<string, PlacedTag>> {
  const [tags, links] = await Promise.all([
    db.selectFrom('tag').select(['id', 'name', 'kind']).where('owner_id', '=', ownerId).execute(),
    db
      .selectFrom('tag_link')
      .select(['child_id', 'parent_id'])
      .where('owner_id', '=', ownerId)
      .execute(),
  ]);
  const byName = new Map(tags.map((tag) => [keyOf(tag.name), tag.id]));
  const linked = (id: string) =>
    links.filter((link) => link.child_id === id).map((link) => link.parent_id);
  return new Map(tags.map((tag) => [tag.id, placed(tag, byName, linked(tag.id))]));
}
