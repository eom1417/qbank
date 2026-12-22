import type { ShareKind } from '../../../contracts/sharing.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { policySentences, type AnyPolicy } from './policy-sentences.js';

/** A share's policy as the plain sentences receivers read, in the reader's language and time. */
export function usePolicyLines(
  kind: ShareKind,
  policy: AnyPolicy,
  chapterNames?: readonly string[],
) {
  const { t, locale } = useI18n();
  const speaker = {
    t,
    date: (iso: string) =>
      new Date(iso).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' }),
  };
  return policySentences(kind, policy, speaker, chapterNames);
}
