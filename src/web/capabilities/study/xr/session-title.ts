import type { MessageKey } from '../../../platform/i18n/catalog-en.js';

const KINDS = ['random', 'new', 'wrong', 'weak', 'due', 'flagged', 'smart_mix'];

/** "Tutor · New": the session's mode and, when it has a name, its kind. */
export const sessionTitle = (t: (key: MessageKey) => string, mode: string, kind: string) => {
  const head = t(mode === 'exam' ? 'xr.home.exam' : 'xr.home.tutor');
  return KINDS.includes(kind) ? `${head} · ${t(`xr.build.kind.${kind}` as MessageKey)}` : head;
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
