import { fill } from '../../../platform/i18n/fill.js';
import type { MessageKey } from '../../../platform/i18n/catalog-en.js';

interface Titled {
  mode: string;
  kind: string;
  bankNames: readonly string[];
}

/** A session by what it is over: its bank, how many banks, or a retry of incorrect ones. */
export const sessionTitle = (t: (key: MessageKey) => string, session: Titled): string => {
  const [first, ...more] = session.bankNames;
  if (session.kind === 'retry') return t('xr.title.retry');
  if (first === undefined) return t(session.mode === 'exam' ? 'xr.home.exam' : 'xr.home.tutor');
  return more.length === 0 ? first : fill(t('xr.title.mixed'), { n: more.length + 1 });
};

/**
 * A finished session opened for review, on one question when `at` is given (S-14). Review is
 * always the study workspace, an exam's too: its exam route goes to the result once finished.
 */
export const reviewPath = (id: string, at?: number) =>
  `/study/sessions/${id}${at === undefined ? '' : `?at=${at}`}`;

/** Where a session is worked on: an exam under its rules, anything else in Tutor. */
export const sessionPath = (mode: string, id: string) =>
  mode === 'exam' ? `/exam/sessions/${id}` : `/study/sessions/${id}`;
