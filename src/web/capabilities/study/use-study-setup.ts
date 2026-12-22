import { useEffect, useMemo, useState } from 'react';
import type {
  MixShares,
  PreviewResponse,
  StudyKind,
  StudyScope,
} from '../../../contracts/study.js';

import { previewStudy } from './api.js';
import { NO_BANK_PICKS, studiedBanks, toggleBank } from './bank-picks.js';
import { useStudyBanks } from './use-study-libraries.js';
import { useScopeChoices, type ScopeOptions } from './use-scope-choices.js';
import type { TimingKind } from './exam-timing.js';
import { useSession } from '../identity/session.js';

/** Smart Mix's announced default (FR-14-001, DEC-10 assumed). */
const DEFAULT_SHARES: MixShares = { new: 50, weak: 30, due: 20 };

/** The live count of questions ready in a choice, and Smart Mix's groups (FR-03-006). */
function usePreview(scope: StudyScope | null, kind: StudyKind, waiting: boolean) {
  const [groups, setGroups] = useState<PreviewResponse['groups'] | null>(null);
  const [available, setAvailable] = useState<number | null>(null);
  useEffect(() => {
    if (waiting) return;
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
  }, [scope, kind, waiting]);
  return { available: scope === null || scope.bankIds.length > 0 ? available : null, groups };
}

/**
 * The scope from the chosen banks and the server-owned picks (FLT-01): books, edition and exam
 * years, systems, categories, topics, favourites; the facets follow the session kind (DF-23).
 */
export function useStudyScope(bankIds: readonly string[], options: ScopeOptions = {}) {
  const choices = useScopeChoices(bankIds, options);
  return { choices, scope: choices.scope };
}

/** The banks to choose from, the ticked ones, and the ones studied (all when none is ticked). */
function useBankChoice(initialBank: string | null) {
  const { banks, loading } = useStudyBanks();
  const [picks, setPicks] = useState(() =>
    initialBank ? { ticked: [initialBank], removed: [] } : NO_BANK_PICKS,
  );
  const studied = useMemo(() => studiedBanks(banks, picks.ticked), [banks, picks.ticked]);
  const toggle = (id: string) => setPicks((now) => toggleBank(banks, now, id));
  return { banks, loading, ticked: picks.ticked, removed: picks.removed, studied, toggle };
}

/** The setup's choices and the live count of questions ready in them (FR-03-006, UI-13). */
export function useStudySetup(initialBank: string | null) {
  const bankChoice = useBankChoice(initialBank);
  const [kind, setKind] = useState<StudyKind>('random');
  // The owner's default session size (Settings → study preferences, FR-02-005, UI-25).
  const { state: session } = useSession();
  const preferred =
    session.status === 'signed-in' ? session.account.preferences.defaultSessionSize : 20;
  const [size, setSize] = useState(preferred);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [mode, setMode] = useState<'tutor' | 'exam'>('tutor');
  const [timing, setTiming] = useState<TimingKind>('total');
  const [amount, setAmount] = useState(30);
  const [shares, setShares] = useState<MixShares>(DEFAULT_SHARES);
  const { choices, scope } = useStudyScope(bankChoice.studied, { kind, favoritesOnly });
  const { available, groups } = usePreview(scope, kind, bankChoice.loading);
  return {
    bankChoice,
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
