import { fill } from '../../../platform/i18n/fill.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';

/** A whole percent of a part, or a dash when there is no whole to divide by. */
export const percentText = (part: number, whole: number) =>
  whole === 0 ? '—' : `${Math.round((part / whole) * 100)}%`;

/** Dates, percents and counted questions in the reader's language (the prototype's useFormat). */
export function useXrFormat() {
  const { t, locale } = useI18n();
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' });
  const plural = new Intl.PluralRules(locale);
  return {
    date: (iso: string) => day.format(new Date(iso)),
    percent: percentText,
    /** "1 question", "6 questions": the noun inflected as the language counts. */
    questions: (n: number) =>
      fill(t(`xr.count.questions.${plural.select(n)}` as MessageKey), { n }),
  };
}
