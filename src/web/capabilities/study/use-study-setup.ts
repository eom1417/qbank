import { useEffect, useMemo, useState } from 'react';
import type {
  MixShares,
  PreviewResponse,
  StudyKind,
  StudyScope,
} from '../../../contracts/study.js';

import { previewStudy } from './api.js';
import { branchesOf, useScopeChoices } from './use-scope-choices.js';
import type { TimingKind } from './ExamOptions.js';
import { useSession } from '../identity/session.js';

/** Smart Mix's announced default (FR-14-001, DEC-10 assumed). */
export const DEFAULT_SHARES: MixShares = { new: 50, weak: 30, due: 20 };

/** The live count of questions ready in a choice, and Smart Mix's groups (FR-03-006). */
function usePreview(scope: StudyScope | null, kind: StudyKind) {
  const [groups, setGroups] = useState<PreviewResponse['groups'] | null>(null);
  const [available, setAvailable] = useState<number | null>(null);
  useEffect(() => {
    let active = true;
    if (scope === null) setAvailable(0);
    else if (scope.bankIds.length > 0)
      previewStudy(scope, kind).then(
        (r) => {
          if (!active) return;
          setAvailable(r.available);
          setGroups(r.groups ?? null);
        },
        () => active && setAvailable(0),
      );
    return () => {
      active = false;
    };
  }, [scope, kind]);
  return { available: scope === null || scope.bankIds.length > 0 ? available : null, groups };
}

/** The scope from the chosen banks, books, years, systems, categories, topics, favourites. */
export function useStudyScope(bankIds: readonly string[], favoritesOnly: boolean) {
  const choices = useScopeChoices(bankIds);
  const { place, systemTagIds, tagIds, untaggedOnly, categoryIds, subtopicIds } = choices;
  const categories = useMemo(
    () => branchesOf(categoryIds, subtopicIds),
    [categoryIds, subtopicIds],
  );
  // No place: the chosen years match no chosen book, so nothing is studied (never all books).
  const scope = useMemo<StudyScope | null>(
    () =>
      place && {
        ...place,
        ...(systemTagIds.length > 0 ? { systemTagIds } : {}),
        ...(tagIds.length > 0 ? { tagIds } : {}),
        ...(categories.length > 0 ? { categories } : {}),
        ...(untaggedOnly ? { untaggedOnly } : {}),
        ...(favoritesOnly ? { favoritesOnly } : {}),
      },
    [place, systemTagIds, tagIds, categories, untaggedOnly, favoritesOnly],
  );
  return { choices, scope };
}

/** The setup's choices and the live count of questions ready in them (FR-03-006, UI-13). */
export function useStudySetup(initialBank: string | null) {
  const [bankIds, setBankIds] = useState<string[]>(initialBank ? [initialBank] : []);
  const [kind, setKind] = useState<StudyKind>('random');
  // The owner's default session size (Settings → study preferences, FR-02-005, UI-25).
  const { state: session } = useSession();
  const preferred =
    session.status === 'signed-in' ? session.account.preferences.defaultSessionSize : 20;
  const [size, setSize] = useState(preferred);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [mode, setMode] = useState<'tutor' | 'exam'>('tutor');
  const [timing, setTiming] = useState<TimingKind>('none');
  const [amount, setAmount] = useState(30);
  const [shares, setShares] = useState<MixShares>(DEFAULT_SHARES);
  const { choices, scope } = useStudyScope(bankIds, favoritesOnly);
  const { available, groups } = usePreview(scope, kind);
  const toggleBank = (id: string) =>
    setBankIds((all) => (all.includes(id) ? all.filter((b) => b !== id) : [...all, id]));
  return {
    bankIds,
    toggleBank,
    clearBanks: () => setBankIds([]),
    kind,
    setKind,
    size,
    setSize,
    favoritesOnly,
    setFavoritesOnly,
    available,
    scope,
    choices,
    mode,
    setMode,
    timing,
    setTiming,
    amount,
    setAmount,
    shares,
    setShares,
    groups,
  };
}
