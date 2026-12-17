// M42: the year of the book a source is, for studying by edition ("PREP 2022.pdf" → 2022). Only
// a file name that names exactly one year proposes it; any doubt leaves it for the owner. The
// same rule backfilled existing sources (migration 202612171000_source_edition_year).

const YEAR = /(?<![0-9])(19[5-9][0-9]|20[0-9]{2})(?![0-9])/g;

/** The one year the file name names, or null when it names none or several. */
export function editionYearOf(fileName: string): number | null {
  const years = new Set([...fileName.matchAll(YEAR)].map((match) => match[1]));
  return years.size === 1 ? Number([...years][0]) : null;
}
