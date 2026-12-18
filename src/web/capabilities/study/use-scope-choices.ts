import { useEffect, useMemo, useState } from 'react';
import type { BooksResponse } from '../../../contracts/study-invites.js';
import type { FacetsResponse, StudyScope } from '../../../contracts/study.js';
import { fetchBooks, fetchFacets } from './api.js';

type Book = BooksResponse['books'][number];
/** A tag the chosen scope holds, with how many of its questions it is on. */
type TagChoice = FacetsResponse['tags'][number];
/** "none" stands for the books whose year is not known. */
export type YearChoice = number | 'none';

/** The question books of the chosen banks, from whichever library they are (M42, M43). */
function useBooks(bankIds: readonly string[]) {
  const [books, setBooks] = useState<Book[]>([]);
  useEffect(() => {
    let active = true;
    if (bankIds.length === 0) setBooks([]);
    else
      fetchBooks(bankIds).then(
        (r) => active && setBooks(r.books),
        () => active && setBooks([]),
      );
    return () => {
      active = false;
    };
  }, [bankIds]);
  return books;
}

/** The books chosen by name and by year together; null when the years match no chosen book. */
export function chosenSources(
  books: readonly Book[],
  sourceIds: readonly string[],
  years: readonly YearChoice[],
) {
  if (years.length === 0) return sourceIds;
  const byYear = books.filter((b) => years.includes(b.editionYear ?? 'none'));
  const both = sourceIds.length > 0 ? byYear.filter((b) => sourceIds.includes(b.id)) : byYear;
  return both.length > 0 ? both.map((b) => b.id) : null;
}

/** The tags the chosen banks and books hold: systems, main categories, subtopics, topics (M50). */
function useTagChoices(scope: StudyScope | null) {
  const [facets, setFacets] = useState<FacetsResponse>({ tags: [], untagged: 0 });
  useEffect(() => {
    let active = true;
    if (scope)
      fetchFacets(scope).then(
        (f) => active && setFacets(f),
        () => {},
      );
    else setFacets({ tags: [], untagged: 0 });
    return () => {
      active = false;
    };
  }, [scope]);
  return useMemo(() => {
    const all: TagChoice[] = facets.tags
      .filter((t) => t.name !== '')
      .sort((a, b) => a.name.localeCompare(b.name));
    return {
      systems: all.filter((t) => t.kind === 'system'),
      categories: all.filter((t) => t.kind === 'category'),
      subtopics: all.filter((t) => t.kind === 'subtopic'),
      topics: all.filter((t) => t.kind === null),
      untagged: facets.untagged,
    };
  }, [facets]);
}

/** The chosen main categories as branches (M50), each with its own chosen subtopics. */
export function branchesOf(categoryIds: readonly string[], subtopicIds: Record<string, string[]>) {
  return categoryIds.map((categoryId) => {
    const subs = subtopicIds[categoryId] ?? [];
    return subs.length > 0 ? { categoryId, subtopicIds: subs } : { categoryId };
  });
}

/** The chosen ids still held; the same array when none is dropped, so no render loops. */
function stillHeld(ids: string[], held: (id: string) => boolean) {
  const kept = ids.filter(held);
  return kept.length === ids.length ? ids : kept;
}

/**
 * The study scope's books, years, systems and topics (M42): every choice is a real filter,
 * a choice the banks no longer hold is dropped, and a year that matches no chosen book never
 * widens to all books (`scope` is null: nothing to study).
 */
export function useScopeChoices(bankIds: readonly string[]) {
  const books = useBooks(bankIds);
  const [sourceIds, setSourceIds] = useState<string[]>([]);
  const [years, setYears] = useState<YearChoice[]>([]);
  const [systemTagIds, setSystemTagIds] = useState<string[]>([]);
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [subtopicIds, setSubtopicIds] = useState<Record<string, string[]>>({});
  const [untaggedOnly, setUntaggedOnly] = useState(false);
  useEffect(() => {
    setSourceIds((ids) => stillHeld(ids, (id) => books.some((b) => b.id === id)));
  }, [books]);
  const sources = useMemo(() => chosenSources(books, sourceIds, years), [books, sourceIds, years]);
  const place = useMemo<StudyScope | null>(
    () =>
      bankIds.length === 0 || sources === null
        ? null
        : { bankIds: [...bankIds], ...(sources.length > 0 ? { sourceIds: [...sources] } : {}) },
    [bankIds, sources],
  );
  const tags = useTagChoices(place);
  useEffect(() => {
    const held = (ids: string[]) =>
      stillHeld(ids, (id) => [...tags.systems, ...tags.topics].some((t) => t.id === id));
    setSystemTagIds(held);
    setTagIds(held);
    setCategoryIds((ids) => stillHeld(ids, (id) => tags.categories.some((t) => t.id === id)));
  }, [tags.systems, tags.topics, tags.categories]);
  const choice = { books, sourceIds, setSourceIds, years, setYears, tags };
  const branches = { categoryIds, setCategoryIds, subtopicIds, setSubtopicIds };
  return {
    ...choice,
    ...branches,
    systemTagIds,
    setSystemTagIds,
    tagIds,
    setTagIds,
    untaggedOnly,
    setUntaggedOnly,
    place,
  };
}
