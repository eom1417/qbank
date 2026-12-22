import { useSettings } from './settings.js';

/**
 * Screen copy in both interface languages, written side by side where it is used:
 * `l('Results', 'النتائج')`. The study workspace keeps its own dictionary.
 */
export function useL() {
  const { lang } = useSettings().settings;
  return (en: string, ar: string) => (lang === 'ar' ? ar : en);
}
export type L = ReturnType<typeof useL>;

/** Numbers and dates in the interface language (Western digits in both, as in the workspace). */
export function useFormat() {
  const { lang } = useSettings().settings;
  const locale = lang === 'ar' ? 'ar-u-nu-latn' : 'en-GB';
  const date = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' });
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
  return {
    date: (ms: number) => date.format(ms),
    percent: (ratio: number) => percent.format(ratio),
    minutes: (seconds: number) =>
      `${Math.max(1, Math.round(seconds / 60))} ${lang === 'ar' ? 'د' : 'min'}`,
  };
}
