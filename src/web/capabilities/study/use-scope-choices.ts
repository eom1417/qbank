import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import type { FacetsResponse, Standing } from '../../../contracts/study-facets.js';
import type { StudyKind, StudyScope } from '../../../contracts/study.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { fetchFacets } from './api.js';
import {
  facetScopeOf,
  keepOffered,
  NO_FACETS,
  NO_PICKS,
  scopeOf,
  tagsOf,
  type Picks,
} from './scope-facets.js';

/** What else the facets depend on: the session kind, favourites only, a browser's status. */
export interface ScopeOptions {
  kind?: StudyKind | undefined;
  favoritesOnly?: boolean | undefined;
  status?: Standing | undefined;
}

/**
 * The server's facets for the latest request only (FLT-03): a reply to an older request is
 * ignored, and `current` says whether the facets answer the picks as they are now.
 */
function useFacets(scope: StudyScope | null, options: ScopeOptions) {
  const key = scope ? JSON.stringify({ scope, ...options }) : '';
  const [state, setState] = useState({ key: '', facets: NO_FACETS });
  useEffect(() => {
    let active = true;
    if (!key) setState({ key: '', facets: NO_FACETS });
    else {
      const asked = JSON.parse(key) as { scope: StudyScope } & ScopeOptions;
      fetchFacets(asked.scope, asked).then(
        (facets) => active && setState({ key, facets }),
        () => {},
      );
    }
    return () => {
      active = false;
    };
  }, [key]);
  return { facets: state.facets, current: state.key === key };
}

/** Every name the facets have shown, so a removed pick can still be named. */
function useNames(facets: FacetsResponse) {
  const { t } = useI18n();
  const names = useRef(new Map<string, string>());
  useEffect(() => {
    for (const book of facets.books) names.current.set(book.id, book.fileName);
    for (const tag of facets.tags) names.current.set(tag.id, tag.name);
  }, [facets]);
  return useCallback(
    (value: string | number) => {
      if (typeof value === 'number') return String(value);
      return value === 'none' ? t('xr.build.noYear') : (names.current.get(value) ?? '');
    },
    [t],
  );
}

/** Each pick's setter, taking a value or an update as `useState`'s do. */
function useSetters(setPicks: Dispatch<SetStateAction<Picks>>) {
  return useMemo(() => {
    const setterOf =
      <K extends keyof Picks>(key: K) =>
      (next: SetStateAction<Picks[K]>) =>
        setPicks((p) => ({ ...p, [key]: typeof next === 'function' ? next(p[key]) : next }));
    return {
      setYears: setterOf('years'),
      setSourceIds: setterOf('sourceIds'),
      setExamYears: setterOf('examYears'),
      setSystemTagIds: setterOf('systemTagIds'),
      setCategoryIds: setterOf('categoryIds'),
      setSubtopicIds: setterOf('subtopicIds'),
      setTagIds: setterOf('tagIds'),
    };
  }, [setPicks]);
}

/** Removes the picks the server's current facets no longer offer; their names, for a notice. */
function useDropStale(
  picks: Picks,
  setPicks: Dispatch<SetStateAction<Picks>>,
  facets: { facets: FacetsResponse; current: boolean },
) {
  const nameOf = useNames(facets.facets);
  const [dropped, setDropped] = useState<string[]>([]);
  useEffect(() => {
    if (!facets.current) return;
    const next = keepOffered(picks, facets.facets);
    if (next.dropped.length === 0) return;
    setPicks(next.picks);
    setDropped(next.dropped.map(nameOf).filter(Boolean));
  }, [picks, setPicks, facets, nameOf]);
  return dropped;
}

/** Editions newest first; books without a year last. */
const newestFirst = <Y extends { year: number | null }>(years: readonly Y[]) =>
  [...years].sort((a, b) => (b.year ?? 0) - (a.year ?? 0));

/**
 * The study scope's choices on the server-owned cascade (M42, FLT-01, FLT-03): edition years,
 * books, exam years, systems, categories, subtopics and topics, every value and count the
 * server's; a pick no longer offered is removed with a one-line notice (`dropped`).
 */
export function useScopeChoices(bankIds: readonly string[], options: ScopeOptions = {}) {
  const { kind, favoritesOnly = false, status } = options;
  const [picks, setPicks] = useState<Picks>(NO_PICKS);
  const [untaggedOnly, setUntaggedOnly] = useState(false);
  const asked = useMemo(() => {
    const place = facetScopeOf(bankIds, picks);
    return place && (favoritesOnly ? { ...place, favoritesOnly } : place);
  }, [bankIds, picks, favoritesOnly]);
  const facets = useFacets(asked, { kind, status });
  const dropped = useDropStale(picks, setPicks, facets);
  const scope = useMemo(
    () => scopeOf(bankIds, picks, { untaggedOnly, favoritesOnly }),
    [bankIds, picks, untaggedOnly, favoritesOnly],
  );
  const tags = useMemo(() => tagsOf(facets.facets), [facets.facets]);
  return {
    ...picks,
    ...useSetters(setPicks),
    books: facets.facets.books,
    editionYears: newestFirst(facets.facets.editionYears),
    examYearChoices: facets.facets.examYears,
    tags,
    untaggedOnly,
    setUntaggedOnly,
    dropped,
    scope,
  };
}
