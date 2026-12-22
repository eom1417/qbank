import { useI18n } from './i18n.js';

/** The local date and time of an ISO instant, in the UI language. */
export function useWhen() {
  const { locale } = useI18n();
  return (iso: string) =>
    new Date(iso).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' });
}
