import { useCallback } from 'react';
import type { SharePolicy } from '../../../contracts/sharing.js';
import { useQuery } from '../../platform/api/use-query.js';
import { fetchTaxonomy } from '../library/taxonomy-api.js';
import { fetchExposure } from './api.js';
import { toggleChapter } from './policy-form.js';
import type { ShareDraft } from './use-share-draft.js';

export interface Chapter {
  id: string;
  name: string;
}

/** The bank's chapters, to choose from and to name in the preview. */
export function useChapters(bankId: string): Chapter[] {
  const { state } = useQuery(useCallback(() => fetchTaxonomy(bankId), [bankId]));
  return state.status === 'ready' ? state.data.chapters : [];
}

const ids = (key: string) => (key ? key.split(',') : []);

/** Before publishing: how much of this choice already went out, or is held by an exam. */
export function useExposure(bankId: string, content: SharePolicy['content']) {
  const chapterKey = content.chapterIds.join(',');
  const fixedKey = content.fixedQuestionIds.join(',');
  const { state } = useQuery(
    useCallback(
      () => fetchExposure(bankId, ids(chapterKey), ids(fixedKey)),
      [bankId, chapterKey, fixedKey],
    ),
  );
  return state.status === 'ready' ? state.data : null;
}

/** Each chapter with whether it is shared, and the change that adds or removes it. */
export function chapterChoices(draft: ShareDraft, chapters: readonly Chapter[]) {
  const chosen = draft.policy.content.chapterIds;
  return chapters.map((chapter) => ({
    ...chapter,
    checked: chosen.includes(chapter.id),
    toggle: () => draft.setPolicy((p) => toggleChapter(p, chapter.id)),
  }));
}

/** The chosen chapters by name, for the owner's preview; none means the whole bank. */
export function chosenChapterNames(draft: ShareDraft, chapters: readonly Chapter[]): string[] {
  const chosen = new Set(draft.policy.content.chapterIds);
  return chapters.filter((c) => chosen.has(c.id)).map((c) => c.name);
}
