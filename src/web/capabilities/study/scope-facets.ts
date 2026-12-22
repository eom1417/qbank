import type { FacetsResponse } from '../../../contracts/study-facets.js';
import type { StudyScope } from '../../../contracts/study.js';

// FLT-01, FLT-03 (D8, DF-22): the scope's picks, and keeping only those the server still offers.
// The server owns every value and count (`/api/study/facets`); the screen only holds the picks.

/** An edition year pick; "none" stands for the books whose year is not known. */
export type YearChoice = number | 'none';

/** Every pick a scope can hold, as the screen keeps it. */
export interface Picks {
  years: YearChoice[];
  sourceIds: string[];
  examYears: number[];
  systemTagIds: string[];
  categoryIds: string[];
  subtopicIds: Record<string, string[]>;
  tagIds: string[];
}

export const NO_PICKS: Picks = {
  years: [],
  sourceIds: [],
  examYears: [],
  systemTagIds: [],
  categoryIds: [],
  subtopicIds: {},
  tagIds: [],
};

export const NO_FACETS: FacetsResponse = {
  editionYears: [],
  books: [],
  examYears: [],
  tags: [],
  untagged: 0,
};

/** A year as a pick, and back as the server takes it. */
export const choiceOf = (year: number | null): YearChoice => year ?? 'none';
const yearOf = (year: YearChoice) => (year === 'none' ? null : year);

const some = <K extends string, T>(key: K, list: readonly T[]) =>
  list.length > 0 ? ({ [key]: [...list] } as Record<K, T[]>) : {};

/** The chosen main categories as branches (M50), each with its own chosen subtopics. */
function branchesOf(categoryIds: readonly string[], subtopicIds: Record<string, string[]>) {
  return categoryIds.map((categoryId) => {
    const subs = subtopicIds[categoryId] ?? [];
    return subs.length > 0 ? { categoryId, subtopicIds: subs } : { categoryId };
  });
}

/** What the facets are asked with: banks, the years, books, exam years and systems picked. */
export function facetScopeOf(bankIds: readonly string[], picks: Picks): StudyScope | null {
  if (bankIds.length === 0) return null;
  return {
    bankIds: [...bankIds],
    ...some('editionYears', picks.years.map(yearOf)),
    ...some('sourceIds', picks.sourceIds),
    ...some('examYears', picks.examYears),
    ...some('systemTagIds', picks.systemTagIds),
  };
}

/** The whole scope: the facets' part, then categories, topics, unclassified and favourites. */
export function scopeOf(
  bankIds: readonly string[],
  picks: Picks,
  marks: { untaggedOnly: boolean; favoritesOnly: boolean },
): StudyScope | null {
  const place = facetScopeOf(bankIds, picks);
  if (!place) return null;
  return {
    ...place,
    ...some('categories', branchesOf(picks.categoryIds, picks.subtopicIds)),
    ...some('tagIds', picks.tagIds),
    ...(marks.untaggedOnly ? { untaggedOnly: true } : {}),
    ...(marks.favoritesOnly ? { favoritesOnly: true } : {}),
  };
}

type Tag = FacetsResponse['tags'][number];

/** The tags the server offers, by their level (M50). */
export function tagsOf(facets: FacetsResponse) {
  const all: Tag[] = facets.tags
    .filter((t) => t.name !== '')
    .sort((a, b) => a.name.localeCompare(b.name));
  return {
    systems: all.filter((t) => t.kind === 'system'),
    categories: all.filter((t) => t.kind === 'category'),
    subtopics: all.filter((t) => t.kind === 'subtopic'),
    topics: all.filter((t) => t.kind === null),
    untagged: facets.untagged,
  };
}

/** The picks a dimension still has, and those no longer offered. */
function split<T>(picked: T[], offered: ReadonlySet<T>) {
  const kept = picked.filter((value) => offered.has(value));
  return {
    kept: kept.length === picked.length ? picked : kept,
    gone: picked.filter((v) => !offered.has(v)),
  };
}

const ids = (tags: readonly Tag[]) => new Set(tags.map((t) => t.id));

/** Each chosen category's subtopics the server still offers under it. */
function keptSubtopics(picks: Picks, subtopics: readonly Tag[], categories: ReadonlySet<string>) {
  const gone: string[] = [];
  const kept: Record<string, string[]> = {};
  for (const [categoryId, subs] of Object.entries(picks.subtopicIds)) {
    if (!categories.has(categoryId)) continue;
    const under = ids(subtopics.filter((s) => s.parentIds.includes(categoryId)));
    const found = split(subs, under);
    kept[categoryId] = found.kept;
    gone.push(...found.gone);
  }
  return { kept, gone };
}

/**
 * The picks the server still offers (FLT-03): a pick no longer offered by the choices above it
 * is removed, never kept as an invisible filter. `dropped` names what was removed (years as
 * themselves, books and tags by id); the same `picks` object comes back when nothing was.
 */
export function keepOffered(picks: Picks, facets: FacetsResponse) {
  const tags = tagsOf(facets);
  const years = split(picks.years, new Set(facets.editionYears.map((y) => choiceOf(y.year))));
  const books = split(picks.sourceIds, new Set(facets.books.map((b) => b.id)));
  const exams = split(picks.examYears, new Set(facets.examYears.map((y) => y.year)));
  const systems = split(picks.systemTagIds, ids(tags.systems));
  const categories = split(picks.categoryIds, ids(tags.categories));
  const topics = split(picks.tagIds, ids(tags.topics));
  const subs = keptSubtopics(picks, tags.subtopics, new Set(categories.kept));
  const dropped: (YearChoice | string)[] = [
    ...years.gone,
    ...books.gone,
    ...exams.gone,
    ...systems.gone,
    ...categories.gone,
    ...topics.gone,
    ...subs.gone,
  ];
  if (dropped.length === 0) return { picks, dropped };
  return {
    picks: {
      years: years.kept,
      sourceIds: books.kept,
      examYears: exams.kept,
      systemTagIds: systems.kept,
      categoryIds: categories.kept,
      subtopicIds: subs.kept,
      tagIds: topics.kept,
    },
    dropped,
  };
}
