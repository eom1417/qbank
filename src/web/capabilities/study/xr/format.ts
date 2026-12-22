import { useDates } from '../../../platform/i18n/dates.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { percentText } from '../../../platform/i18n/percent.js';

/** Dates, percents and counted questions in the reader's language (the prototype's useFormat). */
export function useXrFormat() {
  const { t, locale } = useI18n();
  const { day } = useDates();
  const plural = new Intl.PluralRules(locale);
  return {
    date: day,
    /** A part of a whole; a dash when there is no whole to divide by. */
    percent: (part: number, whole: number) =>
      percentText(locale, whole === 0 ? null : (part / whole) * 100),
    /** "1 question", "6 questions": the noun inflected as the language counts. */
    questions: (n: number) =>
      fill(t(`xr.count.questions.${plural.select(n)}` as MessageKey), { n }),
  };
}
