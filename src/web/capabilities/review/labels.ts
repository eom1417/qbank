import type { MessageKey } from '../../platform/i18n/i18n.js';
import { reviewEn } from '../../platform/i18n/catalog-review-en.js';

const known = (key: string): key is MessageKey => key in reviewEn;

/** What made a version; `restore:<n>` is an earlier version brought back. */
export function originLabel(t: (key: MessageKey) => string, origin: string): string {
  const key = origin.startsWith('restore:')
    ? 'editor.history.origin.undo'
    : `editor.history.origin.${origin}`;
  return known(key) ? t(key) : origin;
}
