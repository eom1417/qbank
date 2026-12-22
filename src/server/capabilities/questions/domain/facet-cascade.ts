// FLT-01 (D8, DF-22, DF-23): the study filters as one server-owned cascade. Each dimension is
// counted on the questions every pick above it leaves: edition years on the scope, books on the
// chosen years, exam years on the chosen books, systems on the chosen exam years, then
// categories, subtopics and topics on the chosen systems. Within a dimension a pick is "any of";
// across dimensions all hold. Nothing here widens: a pick narrows only what is below it.

/** One question of the scope as the filters see it; `tags` are its medical tags only. */
export interface FacetRow {
  id: string;
  sourceId: string;
  fileName: string;
  editionYear: number | null;
  examYear: number | null;
  tags: readonly string[];
}

/** The place picks the cascade applies, each "any of"; empty or missing means all. */
export interface FacetPicks {
  editionYears?: readonly (number | null)[] | undefined;
  sourceIds?: readonly string[] | undefined;
  examYears?: readonly number[] | undefined;
  systemTagIds?: readonly string[] | undefined;
}

type Counts<K> = Map<K, number>;

function countBy<K>(rows: readonly FacetRow[], keysOf: (row: FacetRow) => readonly K[]) {
  const counts: Counts<K> = new Map();
  for (const row of rows)
    for (const key of keysOf(row)) counts.set(key, (counts.get(key) ?? 0) + 1);
  return counts;
}

/** The rows a dimension's picks keep: all of them when nothing is picked there. */
function kept<P>(
  rows: readonly FacetRow[],
  picks: readonly P[] | undefined,
  valueOf: (row: FacetRow) => readonly P[],
) {
  if (picks === undefined || picks.length === 0) return rows;
  return rows.filter((row) => valueOf(row).some((value) => picks.includes(value)));
}

const examOf = (row: FacetRow) => (row.examYear === null ? [] : [row.examYear]);

/** The books the chosen edition years leave, each with its name, year and count. */
function booksOf(rows: readonly FacetRow[]) {
  const counts = countBy(rows, (row) => [row.sourceId]);
  const first = new Map(rows.map((row) => [row.sourceId, row]));
  return [...counts].map(([id, questions]) => {
    const row = first.get(id);
    return { id, fileName: row?.fileName ?? '', editionYear: row?.editionYear ?? null, questions };
  });
}

/**
 * Every dimension's values with their counts, top to bottom. `systems` counts each tag above the
 * system picks and `topics` below them; which tag is a system is the caller's to say.
 */
export function facetCascade(rows: readonly FacetRow[], picks: FacetPicks) {
  const editions = countBy(rows, (row) => [row.editionYear]);
  const inYears = kept(rows, picks.editionYears, (row) => [row.editionYear]);
  const inBooks = kept(inYears, picks.sourceIds, (row) => [row.sourceId]);
  const exams = countBy(inBooks, examOf);
  const inExams = kept(inBooks, picks.examYears, examOf);
  const inSystems = kept(inExams, picks.systemTagIds, (row) => row.tags);
  return {
    editionYears: [...editions].map(([year, questions]) => ({ year, questions })),
    books: booksOf(inYears),
    examYears: [...exams].map(([year, questions]) => ({ year, questions })),
    systems: countBy(inExams, (row) => row.tags),
    topics: countBy(inSystems, (row) => row.tags),
    untagged: inSystems.filter((row) => row.tags.length === 0).length,
  };
}
