import type { Locale } from '../../../contracts/identity.js';
import { useI18n } from './i18n.js';

/** Western digits in both languages; Arabic keeps the sign on the right side of its number. */
const TAG: Record<Locale, string> = { en: 'en-GB', ar: 'ar-u-nu-latn' };

/** A percent (0–100) as a whole number with its sign, or a dash when there is none. */
export const percentText = (locale: Locale, percent: number | null): string =>
  percent === null
    ? '—'
    : new Intl.NumberFormat(TAG[locale], { style: 'percent', maximumFractionDigits: 0 }).format(
        Math.round(percent) / 100,
      );

/** Percents in the reader's language. */
export function usePercent() {
  const { locale } = useI18n();
  return (percent: number | null) => percentText(locale, percent);
}
