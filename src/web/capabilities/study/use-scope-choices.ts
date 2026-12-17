import { useEffect, useMemo, useState } from 'react';
import type { SourceListResponse } from '../../../contracts/sources.js';
import type { FacetsResponse, StudyScope } from '../../../contracts/study.js';
import { isSystemTag } from '../../../contracts/medical-systems.js';
import { fetchTags } from '../library/taxonomy-api.js';
import { fetchSources } from '../sources/api.js';
import { fetchFacets } from './api.js';

type Source = SourceListResponse['sources'][number];
/** A tag the chosen scope holds, with how many of its questions it is on. */
interface TagChoice {
  id: string;
  name: string;
  questions: number;
}
/** "none" stands for the books whose year is not known. */
export type YearChoice = number | 'none';

/** The question books of the chosen banks (an answer-key file holds no questions to study). */
function useBooks(bankIds: readonly string[]) {
  const [books, setBooks] = useState<Source[]>([]);
  useEffect(() => {
    let active = true;
    Promise.all(
      bankIds.map((id) =>
        fetchSources(id).then(
          (r) => r.sources,
          () => [],
        ),
      ),
    ).then(
      (lists) => active && setBooks(lists.flat().filter((s) => s.sourceType !== 'answer_key')),
    );
    return () => {
      active = false;
    };
  }, [bankIds]);
  return books;
}

/** The books chosen by name and by year together; null when the years match no chosen book. */
export function chosenSources(
  books: readonly Source[],
  sourceIds: readonly string[],
  years: readonly YearChoice[],
) {
  if (years.length === 0) return sourceIds;
  const byYear = books.filter((b) => years.includes(b.editionYear ?? 'none'));
  const both = sourceIds.length > 0 ? byYear.filter((b) => sourceIds.includes(b.id)) : byYear;
  return both.length > 0 ? both.map((b) => b.id) : null;
}

/** The tags the chosen banks and books hold, split into systems and topics (M42). */
function useTagChoices(scope: StudyScope | null) {
  const [facets, setFacets] = useState<FacetsResponse>({ tags: [], untagged: 0 });
  const [names, setNames] = useState(new Map<string, string>());
  useEffect(() => {
    fetchTags().then(
      (r) => setNames(new Map(r.tags.map((t) => [t.id, t.name]))),
      () => {},
    );
  }, []);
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
      .flatMap((t) => (names.has(t.id) ? [{ ...t, name: names.get(t.id) ?? '' }] : []))
      .sort((a, b) => a.name.localeCompare(b.name));
    return {
      systems: all.filter((t) => isSystemTag(t.name)),
      topics: all.filter((t) => !isSystemTag(t.name)),
      untagged: facets.untagged,
    };
  }, [facets, names]);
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
  }, [tags.systems, tags.topics]);
  const choice = { books, sourceIds, setSourceIds, years, setYears, tags };
  return {
    ...choice,
    systemTagIds,
    setSystemTagIds,
    tagIds,
    setTagIds,
    untaggedOnly,
    setUntaggedOnly,
    place,
  };
}
