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

/** Each question's own classifications, exam, year and source tags aside (M42). */
export async function medicalTagsOf(db: Db, ownerId: string, ids: readonly string[]) {
  const metadata = new Set(await metadataTagIds(db, ownerId));
  const rows = await db
    .selectFrom('question_tag')
    .select(['question_id', 'tag_id'])
    .where('question_id', 'in', [...ids])
    .execute();
  const tags = new Map<string, string[]>();
  for (const row of rows)
    if (!metadata.has(row.tag_id))
      tags.set(row.question_id, [...(tags.get(row.question_id) ?? []), row.tag_id]);
  return tags;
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

/** One question's system or main category (M51), for results by classification (S-19). */
export interface QuestionClass {
  questionId: string;
  tagId: string;
  name: string;
  kind: 'system' | 'category';
}

/** Which of the owner's questions: those in these banks, or these questions themselves. */
export type ClassScope = { bankIds: readonly string[] } | { questionIds: readonly string[] };

/** The systems and main categories the owner's questions in these banks (or these) carry. */
export async function classesOf(
  db: Db,
  ownerId: string,
  scope: ClassScope,
): Promise<QuestionClass[]> {
  const [column, ids] =
    'bankIds' in scope
      ? (['q.bank_id', scope.bankIds] as const)
      : (['q.id', scope.questionIds] as const);
  if (ids.length === 0) return [];
  const rows = await db
    .selectFrom('question_tag as qt')
    .innerJoin('tag as t', 't.id', 'qt.tag_id')
    .innerJoin('question as q', 'q.id', 'qt.question_id')
    .select(['qt.question_id', 't.id', 't.name', 't.kind'])
    .where('t.owner_id', '=', ownerId)
    .where('q.owner_id', '=', ownerId)
    .where(column, 'in', [...ids])
    .where('t.kind', 'in', ['system', 'category'])
    .execute();
  return rows.map((row) => ({
    questionId: row.question_id,
    tagId: row.id,
    name: row.name,
    kind: row.kind === 'system' ? 'system' : 'category',
  }));
}

const rankOf = (kind: TagKind | null) => (kind === 'system' ? 0 : kind === 'category' ? 1 : 2);

/** What one question is about, by name: its system, its category, then the rest (S-12). */
export async function topicNamesOf(db: Db, ownerId: string, questionId: string) {
  const rows = await db
    .selectFrom('question_tag as qt')
    .innerJoin('tag as t', 't.id', 'qt.tag_id')
    .select(['t.name', 't.kind'])
    .where('t.owner_id', '=', ownerId)
    .where('qt.question_id', '=', questionId)
    .orderBy('t.name')
    .execute();
  return rows
    .filter((row) => !isMetadataTag(row.name))
    .sort((a, b) => rankOf(a.kind) - rankOf(b.kind))
    .map((row) => row.name);
}
