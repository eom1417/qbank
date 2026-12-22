import type { ShareKind } from '../../../contracts/sharing.js';
import { useDates } from '../../platform/i18n/dates.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { policySentences, type AnyPolicy } from './policy-sentences.js';

/** A share's policy as the plain sentences receivers read, in the reader's language and time. */
export function usePolicyLines(
  kind: ShareKind,
  policy: AnyPolicy,
  chapterNames?: readonly string[],
) {
  const { t } = useI18n();
  const speaker = { t, date: useDates().moment };
  return policySentences(kind, policy, speaker, chapterNames);
}
