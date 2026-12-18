import { isUniqueViolation } from '../../../platform/db/errors.js';
import type { Db } from '../../../platform/db/index.js';
import type { TagKind, TagResponse } from '../../../../contracts/library.js';
import type { Tag } from '../domain/taxonomy.js';
import { deleteOwned } from './owned-rows.js';
import { assignTag, mergeTags, updateTag, type TagChanges } from './tag-hierarchy.js';
import type { OwnedRef } from './taxonomy-repository.js';

/** Account-wide tags; names are unique per account, case-insensitively. */
export interface TagRepository {
  list(ownerId: string): Promise<TagResponse[]>;
  insert(
    tag: Tag & { ownerId: string; createdAt: Date; kind?: TagKind | null | undefined },
  ): Promise<'created' | 'name_taken'>;
  update(ref: OwnedRef, changes: TagChanges): Promise<'updated' | 'missing' | 'name_taken'>;
  merge(ownerId: string, fromId: string, intoId: string): Promise<boolean>;
  assign(
    ownerId: string,
    tagId: string,
    change: { add: readonly string[]; remove: readonly string[] },
  ): Promise<{ added: number; removed: number }>;
  delete(ref: OwnedRef): Promise<boolean>;
}

/** The owner's tags with their level, parents and other names (M51), by name. */
async function listTags(db: Db, ownerId: string): Promise<TagResponse[]> {
  const [tags, links, aliases] = await Promise.all([
    db
      .selectFrom('tag')
      .select(['id', 'name', 'kind'])
      .where('owner_id', '=', ownerId)
      .orderBy('name')
      .execute(),
    db
      .selectFrom('tag_link')
      .select(['child_id', 'parent_id'])
      .where('owner_id', '=', ownerId)
      .execute(),
    db
      .selectFrom('tag_alias')
      .select(['tag_id', 'alias'])
      .where('owner_id', '=', ownerId)
      .orderBy('alias')
      .execute(),
  ]);
  return tags.map((tag) => ({
    ...tag,
    parentIds: links.filter((l) => l.child_id === tag.id).map((l) => l.parent_id),
    aliases: aliases.filter((a) => a.tag_id === tag.id).map((a) => a.alias),
  }));
}

export function createTagRepository(db: Db): TagRepository {
  return {
    list: (ownerId) => listTags(db, ownerId),
    async insert(tag) {
      try {
        await db
          .insertInto('tag')
          .values({
            id: tag.id,
            owner_id: tag.ownerId,
            name: tag.name,
            kind: tag.kind ?? null,
            created_at: tag.createdAt,
          })
          .execute();
        return 'created';
      } catch (error) {
        if (isUniqueViolation(error)) return 'name_taken';
        throw error;
      }
    },
    async update(ref, changes) {
      try {
        return (await updateTag(db, ref.ownerId, ref.id, changes)) ? 'updated' : 'missing';
      } catch (error) {
        if (isUniqueViolation(error)) return 'name_taken';
        throw error;
      }
    },
    merge: (ownerId, fromId, intoId) => mergeTags(db, ownerId, fromId, intoId),
    assign: (ownerId, tagId, change) => assignTag(db, ownerId, tagId, change),
    delete: (ref) => deleteOwned(db, 'tag', ref),
  };
}
