import type { Db } from '../../../platform/db/index.js';
import { poolQuery, type PoolFilter } from './study-pool.js';
import { metadataTagIds, placedTags } from './tag-placement.js';

/** Each tag's number of the questions, and the questions with none (metadata tags aside). */
async function tagCounts(db: Db, ownerId: string, ids: readonly string[]) {
  const metadata = new Set(await metadataTagIds(db, ownerId));
  const rows = (
    await db
      .selectFrom('question_tag')
      .select(['tag_id', 'question_id'])
      .where('question_id', 'in', [...ids])
      .execute()
  ).filter((row) => !metadata.has(row.tag_id));
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(row.tag_id, (counts.get(row.tag_id) ?? 0) + 1);
  return { counts, tagged: new Set(rows.map((row) => row.question_id)).size };
}

/**
 * What the scope holds to filter by (M42): each medical tag's number of eligible questions in
 * the chosen banks and sources (the tag choices themselves aside), and how many have none; exam,
 * year and source tags are not offered (the books and years cover them). Each tag says where it
 * sits (M50): system, main category, subtopic, or none, and the tags it sits under.
 */
export async function facetsOf(db: Db, ownerId: string, filter: PoolFilter) {
  if (filter.bankIds.length === 0) return { tags: [], untagged: 0 };
  const scope = { ...filter, tagIds: [], systemTagIds: [], categories: [], untaggedOnly: false };
  const ids = (await poolQuery(db, ownerId, scope).execute()).map((row) => row.id);
  if (ids.length === 0) return { tags: [], untagged: 0 };
  const { counts, tagged } = await tagCounts(db, ownerId, ids);
  const placed = await placedTags(db, ownerId);
  return {
    tags: [...counts].map(([id, questions]) => {
      const tag = placed.get(id);
      const parentIds = (tag?.parentIds ?? []).filter((parent) => placed.has(parent));
      return { id, name: tag?.name ?? '', questions, kind: tag?.kind ?? null, parentIds };
    }),
    untagged: ids.length - tagged,
  };
}
