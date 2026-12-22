import type { Locale } from '../../../contracts/identity.js';
import { useI18n } from './i18n.js';

/** Day before month, Western digits in both interface languages (the accepted prototype's). */
const TAG: Record<Locale, string> = { en: 'en-GB', ar: 'ar-u-nu-latn' };

const part = (locale: Locale, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(TAG[locale], options);

/** The year only when it is not the current one: "5 Dec", "5 Dec 2024". */
const yearOf = (at: Date): Intl.DateTimeFormatOptions =>
  at.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' };

const DAY: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
const CLOCK: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };

/** Dates and times as every screen writes them, in one interface language. */
export function datesIn(locale: Locale) {
  const day = (iso: string) => {
    const at = new Date(iso);
    return part(locale, { ...DAY, ...yearOf(at) }).format(at);
  };
  const clock = (iso: string) => part(locale, CLOCK).format(new Date(iso));
  return {
    /** "5 Dec" */
    day,
    /** "14:05" */
    clock,
    /** "5 Dec, 14:05" */
    moment: (iso: string) => `${day(iso)}${locale === 'ar' ? '،' : ','} ${clock(iso)}`,
    /** A calendar day of the server's ("2026-12-21"), whatever the reader's time zone. */
    calendarDay: (iso: string) => part(locale, { ...DAY, timeZone: 'UTC' }).format(new Date(iso)),
    /** The weekday of a calendar day. */
    weekday: (iso: string, width: 'short' | 'long') =>
      part(locale, { weekday: width, timeZone: 'UTC' }).format(new Date(iso)),
  };
}

export const useDates = () => datesIn(useI18n().locale);
