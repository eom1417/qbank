import { useCallback, useState } from 'react';
import { useQuery } from '../../platform/api/use-query.js';
import { fetchTaxonomy } from '../library/taxonomy-api.js';
import { fetchExportPreview } from './api.js';

/** What an export never holds, as far as this screen can name it (FR-18-006). */
const KNOWN = [
  'ai_sign_ins_and_keys',
  'original_files',
  'attempt_history',
  'study_reports',
] as const;
type KnownExclusion = (typeof KNOWN)[number];

/** The server's exclusions this screen can name; an unknown one is left out, never guessed. */
export const knownExclusions = (notIncluded: readonly string[]): KnownExclusion[] =>
  notIncluded.filter((n): n is KnownExclusion => (KNOWN as readonly string[]).includes(n));

/** A chapter in or out of the export; none chosen means the whole bank. */
export const toggledChapter = (chosen: readonly string[], id: string): string[] =>
  chosen.includes(id) ? chosen.filter((c) => c !== id) : [...chosen, id];

/** The bank's chapters and the owner's choice among them (UI-26, FR-18-003). */
export function useExportChoice(bankId: string) {
  const taxonomy = useQuery(useCallback(() => fetchTaxonomy(bankId), [bankId])).state;
  const [chapterIds, setChapterIds] = useState<string[]>([]);
  const chapters = taxonomy.status === 'ready' ? taxonomy.data.chapters : [];
  const toggle = (id: string) => setChapterIds((all) => toggledChapter(all, id));
  return { chapters, chapterIds, toggle };
}

/** What the chosen export holds and never holds, from the server's own preview (UI-26). */
export const useExportPreview = (bankId: string, chapterIds: readonly string[]) =>
  useQuery(useCallback(() => fetchExportPreview(bankId, chapterIds), [bankId, chapterIds])).state;
