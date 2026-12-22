import type { Db } from '../../../platform/db/index.js';
import { facetCascade, type FacetPicks, type FacetRow } from '../domain/facet-cascade.js';
import { poolQuery, type PoolFilter } from './study-pool.js';
import { medicalTagsOf, placedTags } from './tag-placement.js';

export type { FacetPicks } from '../domain/facet-cascade.js';

const NO_FACETS = { editionYears: [], books: [], examYears: [], tags: [], untagged: 0 };

/** The scope's eligible questions with their book, years and medical tags. */
async function facetRows(db: Db, ownerId: string, filter: PoolFilter, within: Within) {
  const rows = (
    await poolQuery(db, ownerId, filter)
      .clearSelect()
      .select(['q.id', 'q.source_id', 'q.exam_year', 's.file_name', 's.edition_year'])
      .execute()
  ).filter((row) => within === null || within.has(row.id));
  if (rows.length === 0) return [];
  const tags = await medicalTagsOf(
    db,
    ownerId,
    rows.map((row) => row.id),
  );
  return rows.map((row): FacetRow => ({
    id: row.id,
    sourceId: row.source_id,
    fileName: row.file_name,
    editionYear: row.edition_year,
    examYear: row.exam_year,
    tags: tags.get(row.id) ?? [],
  }));
}

/** Only these questions count (the session kind's), or null for all of the scope's. */
type Within = ReadonlySet<string> | null;

/**
 * What the scope holds to filter by (M42, FLT-01): edition years, books, exam years and medical
 * tags, each counted on what the picks above it leave (`facetCascade`). `filter` is the scope
 * without its place picks (banks, the books an invitation opens, marks); `picks` are those.
 * Systems are counted above the system picks, every other tag below them. Each tag says where
 * it sits (M50): system, main category, subtopic, or none, and the tags it sits under.
 */
async function facetsOf(
  db: Db,
  ownerId: string,
  filter: PoolFilter,
  picks: FacetPicks = {},
  within: Within = null,
) {
  if (filter.bankIds.length === 0) return NO_FACETS;
  const rows = await facetRows(db, ownerId, filter, within);
  if (rows.length === 0) return NO_FACETS;
  const found = facetCascade(rows, picks);
  const placed = await placedTags(db, ownerId);
  const countOf = (id: string) =>
    (placed.get(id)?.kind === 'system' ? found.systems : found.topics).get(id) ?? 0;
  const ids = new Set([...found.systems.keys(), ...found.topics.keys()]);
  const tags = [...ids].flatMap((id) => {
    const questions = countOf(id);
    if (questions === 0) return [];
    const tag = placed.get(id);
    const parentIds = (tag?.parentIds ?? []).filter((parent) => placed.has(parent));
    return [{ id, name: tag?.name ?? '', questions, kind: tag?.kind ?? null, parentIds }];
  });
  const { editionYears, books, examYears, untagged } = found;
  return { editionYears, books, examYears, tags, untagged };
}

/** The facets read on one database. */
export const facetsOn =
  (db: Db) => (ownerId: string, filter: PoolFilter, picks?: FacetPicks, within?: Within) =>
    facetsOf(db, ownerId, filter, picks, within);
