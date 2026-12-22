import type { MixShares, StudyKind } from '../../../../contracts/study.js';
import type { MessageKey } from '../../../platform/i18n/catalog-en.js';
import type { TimingKind } from '../exam-timing.js';
import type { useStudySetup } from '../use-study-setup.js';

export type Setup = ReturnType<typeof useStudySetup>;
export type Choices = Setup['choices'];

/** What "Questions" offers: a session kind, or the favourites of any kind. */
export type KindChoice = StudyKind | 'favourites';

/** In the accepted order: all first, Smart Mix last (FR-12-002, FR-14). */
export const KINDS: readonly KindChoice[] = [
  'random',
  'new',
  'wrong',
  'due',
  'flagged',
  'favourites',
  'unanswered',
  'weak',
  'smart_mix',
];

/** The choice shown for the setup: favourites alone, or its kind. */
export const kindChoiceOf = (setup: Setup): KindChoice =>
  setup.kind === 'random' && setup.favoritesOnly ? 'favourites' : setup.kind;

/** "All" and "Favourites" say all there is; another kind keeps "only my favourites" as it was. */
export function chooseKind(setup: Setup, choice: KindChoice) {
  if (choice === 'favourites' || choice === 'random')
    setup.setFavoritesOnly(choice === 'favourites');
  setup.setKind(choice === 'favourites' ? 'random' : choice);
}

/** Which choice emptied the pool, with how to remove just that one; null when it is no filter. */
export function culpritOf(setup: Setup) {
  if (setup.available !== 0) return null;
  if (setup.kind !== 'random' || setup.favoritesOnly)
    return { name: 'xr.build.culprit.kind', clear: () => chooseKind(setup, 'random') } as const;
  if (setup.choices.untaggedOnly)
    return {
      name: 'xr.build.culprit.untagged',
      clear: () => setup.choices.setUntaggedOnly(false),
    } as const;
  return null;
}

/** The accepted lengths, and the learner's own default when it is another number. */
export const countsWith = (preferred: number) =>
  [...new Set([10, 20, 40, 100, 200, preferred])].sort((a, b) => a - b).map(String);

export const mixTotal = (s: MixShares) => s.new + s.weak + s.due;

export const rulesKey = (mode: 'tutor' | 'exam', timing: TimingKind): MessageKey =>
  mode === 'tutor' ? 'xr.build.rules.tutor' : `xr.build.rules.${timing}`;
