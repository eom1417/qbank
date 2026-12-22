import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BrowseResponse } from '../../../../contracts/browse.js';
import { fetchBanks } from '../../../capabilities/library/api.js';
import { browseQuestions } from '../../../capabilities/library/browse-api.js';
import { requestOf, type BrowseFilter } from '../../../capabilities/library/xr/browse-model.js';
import { useStudyScope } from '../../../capabilities/study/use-study-setup.js';
import type { Choices } from '../../../capabilities/study/xr/builder-model.js';
import { useQuery } from '../../../platform/api/use-query.js';

const NOTHING: BrowseResponse = { total: 0, results: [] };

/** Puts a classification from a link in the group it belongs to, so it shows as chosen. */
function placeTag(choices: Choices, tagId: string) {
  const { systems, categories, subtopics, topics } = choices.tags;
  const has = (list: readonly { id: string }[]) => list.some((t) => t.id === tagId);
  if (has(systems)) choices.setSystemTagIds([tagId]);
  else if (has(categories)) choices.setCategoryIds([tagId]);
  else if (has(topics)) choices.setTagIds([tagId]);
  else {
    const parents = subtopics.find((s) => s.id === tagId)?.parentIds ?? [];
    if (parents.length === 0) return false;
    choices.setCategoryIds(parents);
    choices.setSubtopicIds(Object.fromEntries(parents.map((p) => [p, [tagId]])));
  }
  return true;
}

/** A link's preset (a classification, or only the unclassified), applied once and visibly. */
function usePreset(choices: Choices, preset: Preset) {
  const placed = useRef(false);
  const { tags, setUntaggedOnly } = choices;
  useEffect(() => {
    if (preset.untagged) setUntaggedOnly(true);
  }, [preset.untagged, setUntaggedOnly]);
  useEffect(() => {
    if (!preset.tagId || placed.current) return;
    placed.current = placeTag(choices, preset.tagId);
  }, [tags, preset.tagId, choices]);
}

export interface Preset {
  tagId?: string | null | undefined;
  untagged?: boolean | undefined;
}

/** The owner's banks the browser may cover: one fixed bank, the chosen one, or all of them. */
function useBankIds(filter: BrowseFilter, fixedBankId: string | undefined) {
  const { state } = useQuery(useCallback(() => fetchBanks(), []));
  const banks = useMemo(() => (state.status === 'ready' ? state.data.banks : []), [state]);
  const chosen = fixedBankId ?? filter.bankId;
  const bankIds = useMemo(() => (chosen ? [chosen] : banks.map((b) => b.id)), [chosen, banks]);
  return { banks, bankIds };
}

/**
 * The question browser's state (S-07): the browser's own filters, the study scope's place
 * filters (stale choices dropped by the scope itself), one page, and the server's answer.
 */
export function useBrowse(initial: BrowseFilter, fixedBankId?: string, preset: Preset = {}) {
  const [filter, setFilter] = useState(initial);
  const [page, setPage] = useState(0);
  const { banks, bankIds } = useBankIds(filter, fixedBankId);
  const { choices, scope } = useStudyScope(bankIds, { status: filter.status });
  usePreset(choices, preset);
  const base = scope && bankIds.length > 0 ? JSON.stringify(requestOf(filter, scope, 0)) : '';
  useEffect(() => setPage(0), [base]);
  const key = base && JSON.stringify(scope && requestOf(filter, scope, page));
  const load = useCallback(
    () =>
      key
        ? browseQuestions(JSON.parse(key) as Parameters<typeof browseQuestions>[0])
        : Promise.resolve(NOTHING),
    [key],
  );
  const { state, reload } = useQuery(load);
  return { filter, setFilter, page, setPage, banks, choices, state, reload };
}

export type Browse = ReturnType<typeof useBrowse>;
